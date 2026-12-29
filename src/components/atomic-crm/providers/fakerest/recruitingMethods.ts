import {
  isDeclinedKind,
  isRecommendedKind,
  isInProgressKind,
} from "../../pipelines/stageKinds";
import { toLocalIsoDate } from "../../candidates/candidateProfile";
import { letterYear, nextFreeLetterNumber } from "../../letters/letterTemplate";
import type { DataProvider, Identifier, RaRecord } from "ra-core";

import { VacancyOwnershipError } from "../commons/vacancyRules";

import { POSITION_FILLED_REASON } from "../../root/defaultConfiguration";
import type {
  AddCandidatesToVacancyParams,
  AddCandidatesToVacancyResult,
  Application,
  CloseVacancyAsFilledParams,
  CloseVacancyAsFilledResult,
  ApplicationPosition,
  AuditLogEntry,
  Candidate,
  IssueRecommendationLetterParams,
  Vacancy,
  MoveApplicationParams,
  NextLetterNumberParams,
  PipelineStage,
  RecommendationLetter,
  ReplacePipelineStageParams,
} from "../../types";
import { createInterviewRules } from "./interviewRules";

/**
 * The recruiting steps of the demo provider. In Supabase each one is a database
 * function (supabase/schemas/02_functions.sql) running in one transaction; the
 * scenarios of e2e/recruitingScenarios.ts keep both behaving the same.
 */
export interface RecruitingDependencies {
  dataProvider: DataProvider;
  getCurrentStaffId: () => Promise<Identifier | undefined>;
  /**
   * Throws when the signed-in user may not work the vacancy (story #52).
   */
  assertCanWorkVacancy?: (vacancyId: Identifier) => Promise<void>;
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

export const createRecruitingMethods = ({
  dataProvider,
  getCurrentStaffId,
  assertCanWorkVacancy,
  assertAdministrator,
  now = () => new Date(),
}: RecruitingDependencies) => {
  const { cancelFutureInterviews } = createInterviewRules({
    dataProvider,
    now,
  });

  const assertActive = (vacancy: Vacancy) => {
    if (vacancy.status !== "active") throw new Error("The vacancy is closed");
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
      throw new Error("This pipeline has no Declined stage");
    }
    return rejected;
  };

  const logStageChange = async (
    applicationId: Identifier,
    fromStage: PipelineStage | null,
    toStage: PipelineStage,
    staffId: Identifier | undefined,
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
        staff_id: staffId ?? null,
      },
    });

  /**
   * Writes the move of one application: stage, time in stage,
   * index, history row, submission stamp (first entry into a submitted stage
   * only) and rejection fields (set on entering rejected, cleared on leaving).
   */
  const writeMove = async (
    application: Application,
    toStage: PipelineStage,
    options: {
      index?: number;
      rejectionReason?: string;
      staffId: Identifier | undefined;
    },
  ): Promise<Application> => {
    if (isDeclinedKind(toStage.kind) && !options.rejectionReason) {
      throw new Error("A rejection reason is required");
    }
    await assertCanWorkVacancy?.(application.vacancy_id);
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
    // like stamp_submission: see adr/ADR-0302-submission-starts-on-recommendation.md
    if (
      (toStage.kind === "interview" || isRecommendedKind(toStage.kind)) &&
      !application.submitted_at &&
      application.stage_id !== toStage.id
    ) {
      data.submitted_at = changedAt;
      data.submitted_by = options.staffId ?? null;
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
    if (isDeclinedKind(toStage.kind)) {
      await cancelFutureInterviews([application.id]);
    }
    await logStageChange(
      application.id,
      fromStage,
      toStage,
      options.staffId,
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
    const [{ data: application }, toStage, staffId] = await Promise.all([
      dataProvider.getOne<Application>("applications", { id: applicationId }),
      getStage(toStageId),
      getCurrentStaffId(),
    ]);
    await assertCanWorkVacancy?.(application.vacancy_id);
    const { data: vacancy } = await dataProvider.getOne<Vacancy>("vacancies", {
      id: application.vacancy_id,
    });
    assertActive(vacancy);
    if (String(toStage.pipeline_id) !== String(vacancy.pipeline_id)) {
      throw new Error("The target stage must belong to the same pipeline");
    }
    const updated = await writeMove(application, toStage, {
      index,
      rejectionReason,
      staffId,
    });
    if (note?.text) {
      await dataProvider.create("candidate_notes", {
        data: {
          candidate_id: application.candidate_id,
          application_id: application.id,
          text: note.text,
          type: note.type ?? "note",
          date: now().toISOString(),
          staff_id: staffId ?? null,
        },
      });
    }
    return updated;
  };

  const addCandidatesToVacancy = async ({
    vacancyId,
    candidateIds,
    source,
  }: AddCandidatesToVacancyParams): Promise<AddCandidatesToVacancyResult> => {
    const [{ data: vacancy }, staffId] = await Promise.all([
      dataProvider.getOne<Vacancy>("vacancies", { id: vacancyId }),
      getCurrentStaffId(),
    ]);
    await assertCanWorkVacancy?.(vacancyId);
    assertActive(vacancy);
    const [entryStage, existing] = await Promise.all([
      getEntryStage(vacancy.pipeline_id),
      getAll<Application>(dataProvider, "applications", {
        vacancy_id: vacancyId,
      }),
    ]);
    const existingCandidateIds = new Set(
      existing.map((application) => String(application.candidate_id)),
    );
    const uniqueCandidateIds = [...new Set(candidateIds.map(String))].map(
      (id) => candidateIds.find((candidateId) => String(candidateId) === id)!,
    );
    const skippedCandidateIds = uniqueCandidateIds.filter((id) =>
      existingCandidateIds.has(String(id)),
    );
    const toAdd = uniqueCandidateIds.filter(
      (id) => !existingCandidateIds.has(String(id)),
    );
    const added: Application[] = [];
    for (const candidateId of toAdd) {
      const createdAt = now().toISOString();
      const candidateSource =
        source ??
        (
          await dataProvider
            .getOne<Candidate>("candidates", { id: candidateId })
            .catch(() => ({ data: undefined }))
        ).data?.source ??
        null;
      const { data: application } = await dataProvider.create<Application>(
        "applications",
        {
          data: {
            vacancy_id: vacancyId,
            candidate_id: candidateId,
            stage_id: entryStage.id,
            stage_entered_at: createdAt,
            created_at: createdAt,
            index: 0,
            source: candidateSource,
            staff_id: staffId ?? null,
          },
        },
      );
      await logStageChange(
        application.id,
        null,
        entryStage,
        staffId,
        createdAt,
      );
      added.push(application);
    }
    return { added, skippedCandidateIds };
  };

  const declineOpenApplications = async (
    vacancy: Vacancy,
    rejectionReason: string,
    staffId: Identifier | undefined,
  ): Promise<number> => {
    const stages = await getPipelineStages(vacancy.pipeline_id);
    const kindByStageId = new Map(
      stages.map((stage) => [String(stage.id), stage.kind]),
    );
    const rejectedStage = await getRejectedStage(vacancy.pipeline_id);
    const applications = await getAll<Application>(
      dataProvider,
      "applications",
      { vacancy_id: vacancy.id },
    );
    const toReject = applications.filter((application) => {
      const kind = kindByStageId.get(String(application.stage_id));
      return !isRecommendedKind(kind) && !isDeclinedKind(kind);
    });
    for (const application of toReject) {
      await writeMove(application, rejectedStage, { rejectionReason, staffId });
    }
    return toReject.length;
  };

  const closeVacancyAsFilled = async ({
    vacancyId,
    rejectOthers = true,
    rejectionReason = POSITION_FILLED_REASON,
    status = "filled",
    closureReason,
  }: CloseVacancyAsFilledParams): Promise<CloseVacancyAsFilledResult> => {
    const [{ data: vacancy }, staffId] = await Promise.all([
      dataProvider.getOne<Vacancy>("vacancies", { id: vacancyId }),
      getCurrentStaffId(),
    ]);
    // A vacancy that is Filled or Cancelled is never reopened or closed twice
    if (vacancy.status !== "active") {
      throw new Error("Only an active vacancy can be closed");
    }
    // The candidates are declined first, the vacancy closes last: when a decline
    // fails midway the vacancy is still active, so closing it again resumes
    const rejectedCount = rejectOthers
      ? await declineOpenApplications(vacancy, rejectionReason, staffId)
      : 0;
    const { data: updatedVacancy } = await dataProvider.update<Vacancy>(
      "vacancies",
      {
        id: vacancyId,
        data: {
          status,
          // both dates are local ones; never close before the opening date
          closed_at:
            vacancy.closed_at ??
            [toLocalIsoDate(now()), vacancy.opened_at ?? ""].sort()[1],
          ...(closureReason !== undefined
            ? { closure_reason: closureReason }
            : {}),
        },
        previousData: vacancy,
      },
    );
    const applications = await getAll<Application>(
      dataProvider,
      "applications",
      { vacancy_id: vacancyId },
    );
    await cancelFutureInterviews(applications.map(({ id }) => id));
    return { vacancy: updatedVacancy, rejectedCount };
  };

  const replacePipelineStage = async ({
    stageId,
    targetStageId,
  }: ReplacePipelineStageParams): Promise<{ movedCount: number }> => {
    await assertAdministrator?.();
    const [stage, targetStage, staffId] = await Promise.all([
      getStage(stageId),
      getStage(targetStageId),
      getCurrentStaffId(),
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
        staffId,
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
    const [letters, deleted] = await Promise.all([
      getAll<RecommendationLetter>(dataProvider, "recommendation_letters", {}),
      deletedLetterNumbers(),
    ]);
    return nextFreeLetterNumber(
      [...letters.map((letter) => letter.letter_number), ...deleted],
      numberFormat,
      year,
    );
  };

  /** Like deleted_letter_numbers: from the audit log, never used again */
  const deletedLetterNumbers = async (): Promise<string[]> =>
    (
      await getAll<AuditLogEntry>(dataProvider, "audit_log", {
        entity: "letter",
        action: "delete",
      })
    ).map(
      (entry) => (entry.old_value as { letter_number: string }).letter_number,
    );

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
    const [{ data: application }, toStage, staffId] = await Promise.all([
      dataProvider.getOne<Application>("applications", { id: applicationId }),
      getStage(toStageId),
      getCurrentStaffId(),
    ]);
    if (!isRecommendedKind(toStage.kind)) {
      throw new Error("A letter is issued for a move to Recommended");
    }
    const number =
      letterNumber?.trim() ||
      (await nextLetterNumber({
        numberFormat,
        year: letterYear(decisionDate),
      }));
    const { total } = await dataProvider.getList("recommendation_letters", {
      filter: { letter_number: number },
      pagination: { page: 1, perPage: 1 },
      sort: { field: "id", order: "ASC" },
    });
    if (total || (await deletedLetterNumbers()).includes(number)) {
      // the message of the database constraint, which the dialog recognizes
      throw new Error("recommendation_letters_letter_number_key");
    }
    await moveApplication({ applicationId, toStageId });
    const issuedBy =
      staffId != null
        ? (await dataProvider.getOne("staff", { id: staffId })).data
        : null;
    const { data: letter } = await dataProvider.create<RecommendationLetter>(
      "recommendation_letters",
      {
        data: {
          application_id: application.id,
          candidate_id: application.candidate_id,
          vacancy_id: application.vacancy_id,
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
          issued_by: staffId ?? null,
        },
      },
    );
    if (closeVacancy) {
      await closeVacancyAsFilled({
        vacancyId: application.vacancy_id,
        status: "filled",
        closureReason: closeVacancy.closureReason,
        rejectOthers: closeVacancy.declineRest,
        rejectionReason: closeVacancy.rejectionReason,
      });
    }
    return { letter };
  };

  const reorderApplications = async (positions: ApplicationPosition[]) => {
    // like reorder_applications: cards of a closed vacancy or of another
    // recruiter's are refused, and then nothing is written
    for (const { id } of positions) {
      const { data: application } = await dataProvider.getOne<Application>(
        "applications",
        { id },
      );
      await assertCanWorkVacancy?.(application.vacancy_id);
      const { data: vacancy } = await dataProvider.getOne<Vacancy>(
        "vacancies",
        { id: application.vacancy_id },
      );
      if (vacancy.status !== "active") throw new VacancyOwnershipError();
    }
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
    addCandidatesToVacancy,
    closeVacancyAsFilled,
    replacePipelineStage,
  };
};
