import type { Identifier } from "ra-core";

import type { CrmDataProvider } from "../providers/types";
import { POSITION_FILLED_REASON } from "../root/defaultConfiguration";
import type { CloseJobAsFilledResult, JobStatus } from "../types";

/**
 * Closing a vacancy (D7, D21): the one shared way to set a vacancy to Filled
 * or Cancelled. It records the closure reason, stamps the closing date and,
 * unless `declineRest` is false, declines the candidates still in the
 * pipeline. The vacancy page, the bulk close (#66) and Recommend (#69) all
 * call it; it is the dataProvider method `closeJobAsFilled` underneath, so
 * Supabase and the demo provider behave the same.
 */
export type ClosingStatus = Extract<JobStatus, "filled" | "cancelled">;

/** Decline reason (a rejectionReasons value) given to the candidates left behind */
export const DECLINE_REASON_BY_STATUS: Record<ClosingStatus, string> = {
  filled: POSITION_FILLED_REASON,
  cancelled: "job-cancelled",
};

export interface CloseVacancyInput {
  jobId: Identifier;
  status: ClosingStatus;
  /** A value of the closureReasons setting */
  closureReason: string;
  /** Decline the candidates still in the pipeline; default true */
  declineRest?: boolean;
}

export const closeVacancy = (
  dataProvider: Pick<CrmDataProvider, "closeJobAsFilled">,
  { jobId, status, closureReason, declineRest = true }: CloseVacancyInput,
): Promise<CloseJobAsFilledResult> =>
  dataProvider.closeJobAsFilled({
    jobId,
    status,
    closureReason,
    rejectOthers: declineRest,
    rejectionReason: DECLINE_REASON_BY_STATUS[status],
  });
