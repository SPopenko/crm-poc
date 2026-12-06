import type { TranslateFunction } from "ra-core";

import type { Company } from "../types";

export interface TermsDefaults {
  defaultFeePercent: number;
  guaranteeDays: number;
}

type ClientTerms = Pick<
  Company,
  "fee_percent" | "fee_type" | "exclusive" | "guarantee_days"
>;

/** The fee the client pays: its own, else the settings default */
export const getEffectiveFeePercent = (
  client: ClientTerms,
  defaults: TermsDefaults,
): number => client.fee_percent ?? defaults.defaultFeePercent;

/** The guarantee period: the client's own, else the settings default */
export const getEffectiveGuaranteeDays = (
  client: ClientTerms,
  defaults: TermsDefaults,
): number => client.guarantee_days ?? defaults.guaranteeDays;

/** "18%" — drops the trailing zeros of numeric(5,2) values such as "18.00" */
export const formatFeePercent = (feePercent: number | string): string =>
  `${Number(feePercent)}%`;

/**
 * The client's commercial terms on one line, e.g.
 * "18% · Contingency · Exclusive" (list) or
 * "18% · Contingency · Exclusive · 90-day guarantee" (client page).
 */
export const formatClientTerms = (
  client: ClientTerms,
  defaults: TermsDefaults,
  translate: TranslateFunction,
  { withGuarantee = false }: { withGuarantee?: boolean } = {},
): string => {
  const parts = [
    formatFeePercent(getEffectiveFeePercent(client, defaults)),
    client.fee_type === "retained"
      ? translate("resources.companies.terms.retained", { _: "Retained" })
      : translate("resources.companies.terms.contingency", {
          _: "Contingency",
        }),
  ];
  if (client.exclusive) {
    parts.push(
      translate("resources.companies.terms.exclusive", { _: "Exclusive" }),
    );
  }
  if (withGuarantee) {
    parts.push(
      translate("resources.companies.terms.guarantee", {
        days: getEffectiveGuaranteeDays(client, defaults),
        _: "%{days}-day guarantee",
      }),
    );
  }
  return parts.join(" · ");
};

/** A retainer only applies to retained clients: clear it when switching to contingency */
export const withoutStaleRetainer = <T extends Partial<Company>>(
  values: T,
): T =>
  values.fee_type === "retained"
    ? values
    : { ...values, retainer_amount: null };
