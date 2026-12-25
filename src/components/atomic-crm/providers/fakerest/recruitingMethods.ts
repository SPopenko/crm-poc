import {
  isDeclinedKind,
  isRecommendedKind,
  isInProgressKind,
} from "../../pipelines/stageKinds";
import {
  formatLetterNumber,
  nextLetterSequence,
} from "../../letters/letterTemplate";
import type { DataProvider, Identifier, RaRecord } from "ra-core";

import { POSITION_FILLED_REASON } from "../../root/defaultConfiguration";
import type {
  AddCandidatesToJobParams,
  AddCandidatesToJobResult,
  Application,
  CloseJobAsFilledParams,
  CloseJobAsFilledResult,
  ApplicationPosition,
  Contact,
  IssueRecommendationLetterParams,
  Job,
  MoveApplicationParams,
  NextLetterNumberParams,
  PipelineStage,
  RecommendationLetter,
  ReplacePipelineStageParams,
} from "../../types";

/**
 * The recruiting steps of the demo provider. In Supabase each one is a database
 * function (supabase/schemas/02_functions.sql) running in one transaction; the
 * scenarios of e2e/recruitingScenarios.ts keep both behaving the same.
 */
export interface RecruitingDependencies {
  dataProvider: DataProvider;
  getCurrentSalesId: () => Promise<Identifier | undefined>;
  /**
   * Throws when the signed-in user may not work the vacancy (story #52).
   */
  assertCanWorkVacancy?: (jobId: Identifier) => Promise<void>;
  /** Throws when the signed-in user is not an administrator */
  assertAdministrator?: () => Promise<void>;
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

export const createRecruitingMethods = ({
  dataProvider,
  getCurrentSalesId,
  assertCanWorkVacancy,
  assertAdministrator,
  now = () => new Date(),
}: RecruitingDependencies) => {
  const assertActive = (job: Job) => {
    if (job.status !== "active") throw new Error("The vacancy is closed");
  };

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
    // a submission starts at the interview stage (D20)
    if (toStage.kind === "interview" && !application.submitted_at) {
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
    await assertCanWorkVacancy?.(application.job_id);
    const { data: job } = await dataProvider.getOne<Job>("jobs", {
      id: application.job_id,
    });
    assertActive(job);
    if (String(toStage.pipeline_id) !== String(job.pipeline_id)) {
      throw new Error("The target stage must belong to the same pipeline");
    }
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
    await assertCanWorkVacancy?.(jobId);
    assertActive(job);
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

  const declineOpenApplications = async (
    job: Job,
    rejectionReason: string,
    salesId: Identifier | undefined,
  ): Promise<number> => {
    const stages = await getPipelineStages(job.pipeline_id);
    const kindByStageId = new Map(
      stages.map((stage) => [String(stage.id), stage.kind]),
    );
    const rejectedStage = await getRejectedStage(job.pipeline_id);
    const applications = await getAll<Application>(
      dataProvider,
      "applications",
      { job_id: job.id },
    );
    const toReject = applications.filter((application) => {
      const kind = kindByStageId.get(String(application.stage_id));
      return !isRecommendedKind(kind) && !isDeclinedKind(kind);
    });
    for (const application of toReject) {
      await writeMove(application, rejectedStage, { rejectionReason, salesId });
    }
    return toReject.length;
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
    // The candidates are declined first, the vacancy closes last: when a decline
    // fails midway the vacancy is still active, so closing it again resumes
    const rejectedCount = rejectOthers
      ? await declineOpenApplications(job, rejectionReason, salesId)
      : 0;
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
    return { job: updatedJob, rejectedCount };
  };

  const replacePipelineStage = async ({
    stageId,
    targetStageId,
  }: ReplacePipelineStageParams): Promise<{ movedCount: number }> => {
    await assertAdministrator?.();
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

  const nextLetterNumber = async ({
    numberFormat,
    year,
  }: NextLetterNumberParams): Promise<string> => {
    const letters = await getAll<RecommendationLetter>(
      dataProvider,
      "recommendation_letters",
      {},
    );
    return formatLetterNumber(
      numberFormat,
      year,
      nextLetterSequence(
        letters.map((letter) => letter.letter_number),
        numberFormat,
        year,
      ),
    );
  };

  const issueRecommendationLetter = async ({
    applicationId,
    toStageId,
    decisionDate,
    body,
    comment,
    unitName,
    signedBy,
    letterNumber,
    numberFormat,
    closeVacancy,
  }: IssueRecommendationLetterParams): Promise<{
    letter: RecommendationLetter;
  }> => {
    const [{ data: application }, toStage, salesId] = await Promise.all([
      dataProvider.getOne<Application>("applications", { id: applicationId }),
      getStage(toStageId),
      getCurrentSalesId(),
    ]);
    if (!isRecommendedKind(toStage.kind)) {
      throw new Error("A letter is issued for a move to Recommended");
    }
    const number =
      letterNumber?.trim() ||
      (await nextLetterNumber({
        numberFormat,
        year: new Date(decisionDate).getFullYear(),
      }));
    const { total } = await dataProvider.getList("recommendation_letters", {
      filter: { letter_number: number },
      pagination: { page: 1, perPage: 1 },
      sort: { field: "id", order: "ASC" },
    });
    if (total) {
      // the message of the database constraint, which the dialog recognizes
      throw new Error("recommendation_letters_letter_number_key");
    }
    await moveApplication({ applicationId, toStageId });
    const issuedBy =
      salesId != null
        ? (await dataProvider.getOne("sales", { id: salesId })).data
        : null;
    const { data: letter } = await dataProvider.create<RecommendationLetter>(
      "recommendation_letters",
      {
        data: {
          application_id: application.id,
          contact_id: application.contact_id,
          job_id: application.job_id,
          letter_number: number,
          issued_at: now().toISOString(),
          decision_date: decisionDate,
          comment: comment ?? null,
          body,
          unit_name: unitName ?? null,
          signed_by: signedBy ?? null,
          prepared_by: issuedBy
            ? `${issuedBy.first_name} ${issuedBy.last_name}`
            : null,
          issued_by: salesId ?? null,
        },
      },
    );
    if (closeVacancy) {
      await closeJobAsFilled({
        jobId: application.job_id,
        status: "filled",
        closureReason: closeVacancy.closureReason,
        rejectOthers: closeVacancy.declineRest,
        rejectionReason: closeVacancy.rejectionReason,
      });
    }
    return { letter };
  };

  const reorderApplications = async (positions: ApplicationPosition[]) => {
    for (const { id, index } of positions) {
      await dataProvider.update("applications", {
        id,
        data: { index },
        previousData: { id },
      });
    }
  };

  return {
    issueRecommendationLetter,
    nextLetterNumber,
    reorderApplications,
    moveApplication,
    addCandidatesToJob,
    closeJobAsFilled,
    replacePipelineStage,
  };
};

export type RecruitingMethods = ReturnType<typeof createRecruitingMethods>;
