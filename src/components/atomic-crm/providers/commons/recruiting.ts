import {
  isDeclinedKind,
  isRecommendedKind,
  isInProgressKind,
} from "../../pipelines/stageKinds";
import type { DataProvider, Identifier, RaRecord } from "ra-core";

import type { ConfigurationContextValue } from "../../root/ConfigurationContext";
import {
  defaultFeePercent,
  defaultGuaranteeDays,
  PLACED_CANDIDATE_STATUS,
  POSITION_FILLED_REASON,
} from "../../root/defaultConfiguration";
import type {
  AddCandidatesToJobParams,
  AddCandidatesToJobResult,
  Application,
  CloseJobAsFilledParams,
  CloseJobAsFilledResult,
  Company,
  Contact,
  Job,
  MoveApplicationParams,
  Offer,
  PipelineStage,
  Placement,
  PlaceApplicationParams,
  PlaceApplicationResult,
  ReplacePipelineStageParams,
  SwitchJobPipelineParams,
} from "../../types";

/**
 * The recruiting business rules of docs/design/flows.md, written once against
 * the standard dataProvider CRUD methods so that the Supabase and FakeRest
 * providers behave identically. Each provider passes its base dataProvider (no
 * lifecycle callbacks needed), a way to read the configuration and the id of
 * the signed-in user.
 */
export interface RecruitingDependencies {
  dataProvider: DataProvider;
  getConfiguration: () => Promise<Partial<ConfigurationContextValue>>;
  getCurrentSalesId: () => Promise<Identifier | undefined>;
  /**
   * Throws when the signed-in user may not work the vacancy (story #52).
   * Supabase enforces this with RLS, so only the FakeRest provider passes it.
   */
  assertCanWorkVacancy?: (jobId: Identifier) => Promise<void>;
  /** Injectable clock, for tests */
  now?: () => Date;
}

const MAX_ROWS = 10_000;

const getAll = async <T extends RaRecord>(
  dataProvider: DataProvider,
  resource: string,
  filter: Record<string, unknown>,
  sortField = "id",
): Promise<T[]> => {
  const { data } = await dataProvider.getList<T>(resource, {
    filter,
    pagination: { page: 1, perPage: MAX_ROWS },
    sort: { field: sortField, order: "ASC" },
  });
  return data;
};

const toDateString = (date: Date): string => date.toISOString().slice(0, 10);

/** start + days, as a YYYY-MM-DD date; null when the start date is missing */
export const addDays = (startDate: string, days: number): string => {
  const date = new Date(`${startDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return toDateString(date);
};

/** job.fee_percent ?? client.fee_percent ?? settings.defaultFeePercent */
export const getEffectiveFeePercent = (
  job: Pick<Job, "fee_percent">,
  company: Pick<Company, "fee_percent"> | undefined,
  configuration: Partial<ConfigurationContextValue>,
): number =>
  Number(
    job.fee_percent ??
      company?.fee_percent ??
      configuration.defaultFeePercent ??
      defaultFeePercent,
  );

/** client.guarantee_days ?? settings.guaranteeDays */
export const getEffectiveGuaranteeDays = (
  company: Pick<Company, "guarantee_days"> | undefined,
  configuration: Partial<ConfigurationContextValue>,
): number =>
  Number(
    company?.guarantee_days ??
      configuration.guaranteeDays ??
      defaultGuaranteeDays,
  );

export const computeFeeAmount = (salary: number, feePercent: number): number =>
  Math.round((salary * feePercent) / 100);

export const createRecruitingMethods = ({
  dataProvider,
  getConfiguration,
  getCurrentSalesId,
  assertCanWorkVacancy,
  now = () => new Date(),
}: RecruitingDependencies) => {
  const getStage = async (id: Identifier) =>
    (await dataProvider.getOne<PipelineStage>("pipeline_stages", { id })).data;

  const getPipelineStages = (pipelineId: Identifier) =>
    getAll<PipelineStage>(
      dataProvider,
      "pipeline_stages",
      { pipeline_id: pipelineId },
      "position",
    );

  const getEntryStage = async (pipelineId: Identifier) => {
    const stages = await getPipelineStages(pipelineId);
    const entry =
      stages.find((stage) => isInProgressKind(stage.kind)) ?? stages.at(0);
    if (!entry) {
      throw new Error("This pipeline has no stage to add candidates to");
    }
    return entry;
  };

  const getRejectedStage = async (pipelineId: Identifier) => {
    const stages = await getPipelineStages(pipelineId);
    const rejected = stages.find((stage) => isDeclinedKind(stage.kind));
    if (!rejected) {
      throw new Error("This pipeline has no rejected stage");
    }
    return rejected;
  };

  const logStageChange = async (
    applicationId: Identifier,
    fromStage: PipelineStage | null,
    toStage: PipelineStage,
    salesId: Identifier | undefined,
    changedAt: string,
  ) =>
    dataProvider.create("application_stage_changes", {
      data: {
        application_id: applicationId,
        from_stage_id: fromStage?.id ?? null,
        to_stage_id: toStage.id,
        to_stage_name: toStage.name,
        changed_at: changedAt,
        created_at: changedAt,
        sales_id: salesId ?? null,
      },
    });

  /**
   * Writes the move of one application (flows.md §2): stage, time in stage,
   * index, history row, submission stamp (first entry into a submitted stage
   * only) and rejection fields (set on entering rejected, cleared on leaving).
   */
  const writeMove = async (
    application: Application,
    toStage: PipelineStage,
    options: {
      index?: number;
      rejectionReason?: string;
      salesId: Identifier | undefined;
    },
  ): Promise<Application> => {
    if (isDeclinedKind(toStage.kind) && !options.rejectionReason) {
      throw new Error("A rejection reason is required");
    }
    await assertCanWorkVacancy?.(application.job_id);
    const changedAt = now().toISOString();
    const fromStage =
      application.stage_id != null
        ? await getStage(application.stage_id).catch(() => null)
        : null;
    const data: Partial<Application> = {
      stage_id: toStage.id,
      stage_entered_at: changedAt,
      index: options.index ?? 0,
    };
    // a submission starts at the interview stage (D20); v1 pipelines also had a submitted kind
    if (
      (toStage.kind === "submitted" || toStage.kind === "interview") &&
      !application.submitted_at
    ) {
      data.submitted_at = changedAt;
      data.submitted_by = options.salesId ?? null;
    }
    if (isDeclinedKind(toStage.kind)) {
      data.rejection_reason = options.rejectionReason;
      data.rejected_at = changedAt;
    } else if (application.rejection_reason || application.rejected_at) {
      data.rejection_reason = null;
      data.rejected_at = null;
    }
    const { data: updated } = await dataProvider.update<Application>(
      "applications",
      { id: application.id, data, previousData: application },
    );
    await logStageChange(
      application.id,
      fromStage,
      toStage,
      options.salesId,
      changedAt,
    );
    return updated;
  };

  const moveApplication = async ({
    applicationId,
    toStageId,
    index,
    rejectionReason,
    note,
  }: MoveApplicationParams): Promise<Application> => {
    const [{ data: application }, toStage, salesId] = await Promise.all([
      dataProvider.getOne<Application>("applications", { id: applicationId }),
      getStage(toStageId),
      getCurrentSalesId(),
    ]);
    const updated = await writeMove(application, toStage, {
      index,
      rejectionReason,
      salesId,
    });
    if (note?.text) {
      await dataProvider.create("contact_notes", {
        data: {
          contact_id: application.contact_id,
          application_id: application.id,
          text: note.text,
          type: note.type ?? "note",
          date: now().toISOString(),
          sales_id: salesId ?? null,
        },
      });
    }
    return updated;
  };

  const addCandidatesToJob = async ({
    jobId,
    contactIds,
    source,
  }: AddCandidatesToJobParams): Promise<AddCandidatesToJobResult> => {
    const [{ data: job }, salesId] = await Promise.all([
      dataProvider.getOne<Job>("jobs", { id: jobId }),
      getCurrentSalesId(),
    ]);
    const [entryStage, existing] = await Promise.all([
      getEntryStage(job.pipeline_id),
      getAll<Application>(dataProvider, "applications", { job_id: jobId }),
    ]);
    const existingContactIds = new Set(
      existing.map((application) => String(application.contact_id)),
    );
    const uniqueContactIds = [...new Set(contactIds.map(String))].map((id) =>
      contactIds.find((contactId) => String(contactId) === id)!,
    );
    const skippedContactIds = uniqueContactIds.filter((id) =>
      existingContactIds.has(String(id)),
    );
    const toAdd = uniqueContactIds.filter(
      (id) => !existingContactIds.has(String(id)),
    );
    const added: Application[] = [];
    for (const contactId of toAdd) {
      const createdAt = now().toISOString();
      const candidateSource =
        source ??
        (
          await dataProvider
            .getOne<Contact>("contacts", { id: contactId })
            .catch(() => ({ data: undefined }))
        ).data?.source ??
        null;
      const { data: application } = await dataProvider.create<Application>(
        "applications",
        {
          data: {
            job_id: jobId,
            contact_id: contactId,
            stage_id: entryStage.id,
            stage_entered_at: createdAt,
            created_at: createdAt,
            index: 0,
            source: candidateSource,
            sales_id: salesId ?? null,
          },
        },
      );
      await logStageChange(
        application.id,
        null,
        entryStage,
        salesId,
        createdAt,
      );
      added.push(application);
    }
    return { added, skippedContactIds };
  };

  const placeApplication = async ({
    applicationId,
    salary,
    startDate,
    feePercent,
    feeAmount,
    guaranteeEndDate,
    offerId,
    salesId: creditedSalesId,
  }: PlaceApplicationParams): Promise<PlaceApplicationResult> => {
    if (!startDate) {
      throw new Error("A start date is required to place a candidate");
    }
    const [{ data: application }, configuration, salesId] = await Promise.all([
      dataProvider.getOne<Application>("applications", { id: applicationId }),
      getConfiguration(),
      getCurrentSalesId(),
    ]);
    const { data: job } = await dataProvider.getOne<Job>("jobs", {
      id: application.job_id,
    });
    const { data: company } = await dataProvider.getOne<Company>("companies", {
      id: job.company_id,
    });
    const placedStage = (await getPipelineStages(job.pipeline_id)).find(
      (stage) => isRecommendedKind(stage.kind),
    );
    if (!placedStage) {
      throw new Error("This pipeline has no placed stage");
    }
    const effectiveFeePercent =
      feePercent ?? getEffectiveFeePercent(job, company, configuration);
    const guaranteeDays = getEffectiveGuaranteeDays(company, configuration);

    const { data: placement } = await dataProvider.create<Placement>(
      "placements",
      {
        data: {
          application_id: application.id,
          job_id: job.id,
          contact_id: application.contact_id,
          company_id: job.company_id,
          offer_id: offerId ?? null,
          salary,
          start_date: startDate,
          fee_percent: effectiveFeePercent,
          fee_amount:
            feeAmount ?? computeFeeAmount(salary, effectiveFeePercent),
          guarantee_end_date:
            guaranteeEndDate === undefined
              ? addDays(startDate, guaranteeDays)
              : guaranteeEndDate,
          placed_at: toDateString(now()),
          invoice_status: "not_invoiced",
          sales_id: creditedSalesId ?? job.sales_id ?? salesId ?? null,
          created_at: now().toISOString(),
        },
      },
    );

    const updatedApplication = await writeMove(application, placedStage, {
      salesId,
    });

    const { data: contact } = await dataProvider.getOne<Contact>("contacts", {
      id: application.contact_id,
    });
    await dataProvider.update<Contact>("contacts", {
      id: contact.id,
      data: { status: PLACED_CANDIDATE_STATUS },
      previousData: contact,
    });

    if (offerId != null) {
      const { data: offer } = await dataProvider.getOne<Offer>("offers", {
        id: offerId,
      });
      if (offer.status !== "accepted") {
        await dataProvider.update<Offer>("offers", {
          id: offerId,
          data: {
            status: "accepted",
            responded_at: offer.responded_at ?? toDateString(now()),
          },
          previousData: offer,
        });
      }
    }

    const applications = await getAll<Application>(
      dataProvider,
      "applications",
      { job_id: job.id },
    );
    const placedStageIds = new Set(
      (await getPipelineStages(job.pipeline_id))
        .filter((stage) => isRecommendedKind(stage.kind))
        .map((stage) => String(stage.id)),
    );
    const placedCount = applications.filter((item) =>
      placedStageIds.has(String(item.stage_id)),
    ).length;

    return {
      placement,
      application: updatedApplication,
      jobFilled: placedCount >= job.openings,
    };
  };

  const closeJobAsFilled = async ({
    jobId,
    rejectOthers = true,
    rejectionReason = POSITION_FILLED_REASON,
    status = "filled",
    closureReason,
  }: CloseJobAsFilledParams): Promise<CloseJobAsFilledResult> => {
    const [{ data: job }, salesId] = await Promise.all([
      dataProvider.getOne<Job>("jobs", { id: jobId }),
      getCurrentSalesId(),
    ]);
    // A vacancy that is Filled or Cancelled is never reopened or closed twice
    if (job.status !== "active") {
      throw new Error("Only an active vacancy can be closed");
    }
    const { data: updatedJob } = await dataProvider.update<Job>("jobs", {
      id: jobId,
      data: {
        status,
        closed_at: job.closed_at ?? toDateString(now()),
        ...(closureReason !== undefined
          ? { closure_reason: closureReason }
          : {}),
      },
      previousData: job,
    });
    if (!rejectOthers) {
      return { job: updatedJob, rejectedCount: 0 };
    }
    const stages = await getPipelineStages(job.pipeline_id);
    const kindByStageId = new Map(
      stages.map((stage) => [String(stage.id), stage.kind]),
    );
    const rejectedStage = await getRejectedStage(job.pipeline_id);
    const applications = await getAll<Application>(
      dataProvider,
      "applications",
      { job_id: jobId },
    );
    const toReject = applications.filter((application) => {
      const kind = kindByStageId.get(String(application.stage_id));
      return !isRecommendedKind(kind) && !isDeclinedKind(kind);
    });
    for (const application of toReject) {
      await writeMove(application, rejectedStage, {
        rejectionReason,
        salesId,
      });
    }
    return { job: updatedJob, rejectedCount: toReject.length };
  };

  const replacePipelineStage = async ({
    stageId,
    targetStageId,
  }: ReplacePipelineStageParams): Promise<{ movedCount: number }> => {
    const [stage, targetStage, salesId] = await Promise.all([
      getStage(stageId),
      getStage(targetStageId),
      getCurrentSalesId(),
    ]);
    if (String(stage.pipeline_id) !== String(targetStage.pipeline_id)) {
      throw new Error("The target stage must belong to the same pipeline");
    }
    const applications = await getAll<Application>(
      dataProvider,
      "applications",
      { stage_id: stageId },
    );
    for (const application of applications) {
      await writeMove(application, targetStage, {
        salesId,
        rejectionReason: isDeclinedKind(targetStage.kind)
          ? (application.rejection_reason ?? "other")
          : undefined,
      });
    }
    await dataProvider.delete("pipeline_stages", {
      id: stageId,
      previousData: stage,
    });
    return { movedCount: applications.length };
  };

  const switchJobPipeline = async ({
    jobId,
    pipelineId,
    stageMapping,
  }: SwitchJobPipelineParams): Promise<Job> => {
    const [{ data: job }, salesId, newStages] = await Promise.all([
      dataProvider.getOne<Job>("jobs", { id: jobId }),
      getCurrentSalesId(),
      getPipelineStages(pipelineId),
    ]);
    const newStagesById = new Map(
      newStages.map((stage) => [String(stage.id), stage]),
    );
    const applications = await getAll<Application>(
      dataProvider,
      "applications",
      { job_id: jobId },
    );
    for (const application of applications) {
      const target = newStagesById.get(
        String(stageMapping[String(application.stage_id)]),
      );
      if (!target) {
        throw new Error(
          `No stage of the new pipeline is mapped for stage ${application.stage_id}`,
        );
      }
    }
    for (const application of applications) {
      const target = newStagesById.get(
        String(stageMapping[String(application.stage_id)]),
      )!;
      await writeMove(application, target, {
        salesId,
        index: application.index,
        rejectionReason: isDeclinedKind(target.kind)
          ? (application.rejection_reason ?? "other")
          : undefined,
      });
    }
    const { data: updatedJob } = await dataProvider.update<Job>("jobs", {
      id: jobId,
      data: { pipeline_id: pipelineId },
      previousData: job,
    });
    return updatedJob;
  };

  return {
    moveApplication,
    addCandidatesToJob,
    placeApplication,
    closeJobAsFilled,
    replacePipelineStage,
    switchJobPipeline,
  };
};

export type RecruitingMethods = ReturnType<typeof createRecruitingMethods>;
