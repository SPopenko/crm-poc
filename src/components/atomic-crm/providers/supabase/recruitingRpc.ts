import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  AddCandidatesToVacancyParams,
  AddCandidatesToVacancyResult,
  Application,
  ApplicationPosition,
  CloseVacancyAsFilledParams,
  CloseVacancyAsFilledResult,
  IssueRecommendationLetterParams,
  MoveApplicationParams,
  NextLetterNumberParams,
  RecommendationLetter,
  ReplacePipelineStageParams,
} from "../../types";

export type Rpc = (
  fn: string,
  args: Record<string, unknown>,
) => PromiseLike<{ data: any; error: { message: string } | null }>;

/**
 * Calls database functions in the user's time zone, so that `current_date`
 * (the closing date of a vacancy) is the user's date rather than the UTC one.
 */
export const rpcInUserTimeZone =
  (client: Pick<SupabaseClient, "rpc">): Rpc =>
  (fn, args) => {
    const call = client.rpc(fn, args);
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    // A browser that cannot tell its zone reports none or "Etc/Unknown", which
    // the server refuses: such a call keeps the server's UTC dates
    return !zone || zone === "Etc/Unknown"
      ? call
      : call.setHeader("Prefer", `timezone=${zone}`);
  };

/**
 * The recruiting steps as database functions, one transaction each. The demo
 * provider implements the same methods in ../fakerest/recruitingMethods.ts.
 * Kept free of app configuration so the end-to-end scenarios can run it.
 */
export const createRpcRecruitingMethods = (rpc: Rpc) => {
  const call = async <T>(fn: string, args: Record<string, unknown>) => {
    const { data, error } = await rpc(fn, args);
    if (error) throw new Error(error.message);
    return data as T;
  };

  return {
    moveApplication: ({
      applicationId,
      toStageId,
      index,
      rejectionReason,
      note,
    }: MoveApplicationParams) =>
      call<Application>("move_application", {
        p_application_id: applicationId,
        p_stage_id: toStageId,
        p_index: index ?? 0,
        p_rejection_reason: rejectionReason ?? null,
        p_note: note?.text ?? null,
        p_note_type: note?.type ?? null,
      }),

    addCandidatesToVacancy: ({
      vacancyId,
      candidateIds,
      source,
    }: AddCandidatesToVacancyParams) =>
      call<AddCandidatesToVacancyResult>("add_candidates_to_vacancy", {
        p_vacancy_id: vacancyId,
        p_candidate_ids: candidateIds,
        p_source: source ?? null,
      }),

    closeVacancyAsFilled: ({
      vacancyId,
      rejectOthers = true,
      rejectionReason = "position-filled",
      status = "filled",
      closureReason,
    }: CloseVacancyAsFilledParams) =>
      call<CloseVacancyAsFilledResult>("close_vacancy", {
        p_vacancy_id: vacancyId,
        p_status: status,
        p_closure_reason: closureReason ?? null,
        p_decline_rest: rejectOthers,
        p_rejection_reason: rejectionReason,
      }),

    replacePipelineStage: ({
      stageId,
      targetStageId,
    }: ReplacePipelineStageParams) =>
      call<{ movedCount: number }>("replace_pipeline_stage", {
        p_stage_id: stageId,
        p_target_stage_id: targetStageId,
      }),

    issueRecommendationLetter: ({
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
    }: IssueRecommendationLetterParams) =>
      call<{ letter: RecommendationLetter }>("issue_recommendation_letter", {
        p_application_id: applicationId,
        p_stage_id: toStageId,
        p_decision_date: decisionDate,
        p_body: body,
        p_comment: comment ?? null,
        p_unit_name: unitName ?? null,
        p_signed_by: signedBy ?? null,
        p_letter_number: letterNumber ?? null,
        p_number_format: numberFormat,
        p_close_vacancy: closeVacancy != null,
        p_decline_rest: closeVacancy?.declineRest ?? false,
        p_closure_reason: closeVacancy?.closureReason ?? null,
        p_rejection_reason: closeVacancy?.rejectionReason ?? "position-filled",
      }),

    nextLetterNumber: ({ numberFormat, year }: NextLetterNumberParams) =>
      call<string>("next_letter_number", {
        p_format: numberFormat,
        p_year: year,
      }),

    reorderApplications: async (positions: ApplicationPosition[]) => {
      if (positions.length === 0) return;
      await call<void>("reorder_applications", {
        p_ids: positions.map(({ id }) => id),
        p_indexes: positions.map(({ index }) => index),
      });
    },
  };
};
