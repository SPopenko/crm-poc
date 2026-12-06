import type { ConfigurationContextValue } from "../root/ConfigurationContext";
import {
  addDays,
  computeFeeAmount,
  getEffectiveFeePercent,
  getEffectiveGuaranteeDays,
} from "../providers/commons/recruiting";
import type { Company, Job, Offer } from "../types";

/** salary: latest offer, then the candidate's expected salary, then the job maximum */
export const getSalaryPrefill = ({
  latestOffer,
  expectedSalary,
  job,
}: {
  latestOffer?: Pick<Offer, "salary"> | null;
  expectedSalary?: number | null;
  job?: Pick<Job, "salary_max"> | null;
}): number | null =>
  latestOffer?.salary ?? expectedSalary ?? job?.salary_max ?? null;

export interface PlacementTerms {
  feePercent: number;
  feeAmount: number;
  /** null until a start date is known */
  guaranteeEndDate: string | null;
  guaranteeDays: number;
}

/**
 * Fee and guarantee of a placement from the client's terms. The fee percent is
 * job > client > settings, the amount is round(salary * % / 100), the guarantee
 * ends start date + client days (else settings days). `feePercent` and
 * `feeAmount` overrides model the user editing the fields: editing the percent
 * recomputes the amount, editing the amount keeps the percent as is.
 */
export const computePlacementTerms = ({
  salary,
  startDate,
  job,
  company,
  configuration,
  feePercentOverride,
  feeAmountOverride,
}: {
  salary: number;
  startDate?: string | null;
  job: Pick<Job, "fee_percent">;
  company?: Pick<Company, "fee_percent" | "guarantee_days">;
  configuration: Partial<ConfigurationContextValue>;
  feePercentOverride?: number;
  feeAmountOverride?: number;
}): PlacementTerms => {
  const feePercent =
    feePercentOverride ?? getEffectiveFeePercent(job, company, configuration);
  const guaranteeDays = getEffectiveGuaranteeDays(company, configuration);
  return {
    feePercent,
    feeAmount: feeAmountOverride ?? computeFeeAmount(salary, feePercent),
    guaranteeEndDate: startDate ? addDays(startDate, guaranteeDays) : null,
    guaranteeDays,
  };
};
