import { describe, expect, it } from "vitest";

import { computePlacementTerms, getSalaryPrefill } from "./placementFee";

const settings = { defaultFeePercent: 20, guaranteeDays: 90 };

describe("computePlacementTerms", () => {
  it("prefers the job fee over the client fee over the settings fee", () => {
    const company = { fee_percent: 18, guarantee_days: 60 };
    const base = {
      salary: 80000,
      startDate: "2027-01-01",
      configuration: settings,
    };

    expect(
      computePlacementTerms({ ...base, job: { fee_percent: 25 }, company }),
    ).toMatchObject({ feePercent: 25, feeAmount: 20000 });
    expect(
      computePlacementTerms({ ...base, job: { fee_percent: null }, company }),
    ).toMatchObject({ feePercent: 18, feeAmount: 14400 });
    expect(
      computePlacementTerms({
        ...base,
        job: { fee_percent: null },
        company: { fee_percent: null, guarantee_days: null },
      }),
    ).toMatchObject({ feePercent: 20, feeAmount: 16000 });
  });

  it("rounds the fee amount to a whole number", () => {
    const terms = computePlacementTerms({
      salary: 50333,
      job: { fee_percent: 17.5 },
      configuration: settings,
    });

    expect(terms.feeAmount).toBe(8808);
  });

  it("ends the guarantee at the start date plus the client's days, else the settings days", () => {
    const job = { fee_percent: null };
    const startDate = "2027-01-01";

    expect(
      computePlacementTerms({
        salary: 1,
        startDate,
        job,
        company: { fee_percent: null, guarantee_days: 30 },
        configuration: settings,
      }).guaranteeEndDate,
    ).toBe("2027-01-31");
    expect(
      computePlacementTerms({
        salary: 1,
        startDate,
        job,
        company: { fee_percent: null, guarantee_days: null },
        configuration: settings,
      }).guaranteeEndDate,
    ).toBe("2027-04-01");
  });

  it("has no guarantee end until a start date is set", () => {
    const terms = computePlacementTerms({
      salary: 1,
      startDate: "",
      job: { fee_percent: null },
      configuration: settings,
    });

    expect(terms.guaranteeEndDate).toBeNull();
  });

  it("recomputes the amount when the percent is edited and keeps an edited amount", () => {
    const base = {
      salary: 100000,
      job: { fee_percent: 25 },
      configuration: settings,
    };

    expect(
      computePlacementTerms({ ...base, feePercentOverride: 10 }),
    ).toMatchObject({ feePercent: 10, feeAmount: 10000 });
    expect(
      computePlacementTerms({ ...base, feeAmountOverride: 12345 }),
    ).toMatchObject({ feePercent: 25, feeAmount: 12345 });
  });
});

describe("getSalaryPrefill", () => {
  it("falls back from the latest offer to expected salary to the job maximum", () => {
    expect(
      getSalaryPrefill({
        latestOffer: { salary: 90000 },
        expectedSalary: 80000,
        job: { salary_max: 100000 },
      }),
    ).toBe(90000);
    expect(
      getSalaryPrefill({ expectedSalary: 80000, job: { salary_max: 100000 } }),
    ).toBe(80000);
    expect(getSalaryPrefill({ job: { salary_max: 100000 } })).toBe(100000);
    expect(getSalaryPrefill({})).toBeNull();
  });
});
