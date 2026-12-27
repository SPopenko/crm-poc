import type { Identifier } from "ra-core";

import type { CrmDataProvider } from "../providers/types";
import { POSITION_FILLED_REASON } from "../root/defaultConfiguration";
import type { CloseVacancyAsFilledResult, VacancyStatus } from "../types";

/**
 * Closing a vacancy (D7, D21): the one shared way to set a vacancy to Filled
 * or Cancelled. It records the closure reason, stamps the closing date and,
 * unless `declineRest` is false, declines the candidates still in the
 * pipeline. The vacancy page, the bulk close (#66) and Recommend (#69) all
 * call it; it is the dataProvider method `closeVacancyAsFilled` underneath, so
 * Supabase and the demo provider behave the same.
 */
export type ClosingStatus = Extract<VacancyStatus, "filled" | "cancelled">;

/** Decline reason (a rejectionReasons value) given to the candidates left behind */
export const DECLINE_REASON_BY_STATUS: Record<ClosingStatus, string> = {
  filled: POSITION_FILLED_REASON,
  cancelled: "vacancy-cancelled",
};

export interface CloseVacancyInput {
  vacancyId: Identifier;
  status: ClosingStatus;
  /** A value of the closureReasons setting */
  closureReason: string;
  /** Decline the candidates still in the pipeline; default true */
  declineRest?: boolean;
}

export const closeVacancy = (
  dataProvider: Pick<CrmDataProvider, "closeVacancyAsFilled">,
  { vacancyId, status, closureReason, declineRest = true }: CloseVacancyInput,
): Promise<CloseVacancyAsFilledResult> =>
  dataProvider.closeVacancyAsFilled({
    vacancyId,
    status,
    closureReason,
    rejectOthers: declineRest,
    rejectionReason: DECLINE_REASON_BY_STATUS[status],
  });
