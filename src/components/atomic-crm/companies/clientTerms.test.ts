import { formatClientTerms, formatFeePercent } from "./clientTerms";

const defaults = { defaultFeePercent: 20, guaranteeDays: 90 };

// Polyglot-like stub: returns the default text with %{var} interpolated
const translate = (_key: string, options?: Record<string, unknown>): string =>
  String(options?._ ?? "").replace(/%\{(\w+)\}/g, (_match, name: string) =>
    String(options?.[name] ?? ""),
  );

describe("formatClientTerms", () => {
  it("shows fee, contingency and exclusivity on one line", () => {
    const terms = formatClientTerms(
      { fee_percent: 18, fee_type: "contingency", exclusive: true },
      defaults,
      translate,
    );

    expect(terms).toBe("18% · Contingency · Exclusive");
  });

  it("omits exclusivity for a non-exclusive retained client", () => {
    const terms = formatClientTerms(
      { fee_percent: 25, fee_type: "retained", exclusive: false },
      defaults,
      translate,
    );

    expect(terms).toBe("25% · Retained");
  });

  it("falls back to the settings fee and guarantee when the client has none", () => {
    const terms = formatClientTerms(
      { fee_percent: null, fee_type: "contingency", guarantee_days: null },
      defaults,
      translate,
      { withGuarantee: true },
    );

    expect(terms).toBe("20% · Contingency · 90-day guarantee");
  });

  it("uses the client's own guarantee period when set", () => {
    const terms = formatClientTerms(
      { fee_percent: 18, fee_type: "contingency", guarantee_days: 60 },
      defaults,
      translate,
      { withGuarantee: true },
    );

    expect(terms).toBe("18% · Contingency · 60-day guarantee");
  });
});

describe("formatFeePercent", () => {
  it("drops the trailing zeros PostgREST returns for numeric columns", () => {
    expect(formatFeePercent("18.00")).toBe("18%");
    expect(formatFeePercent(17.5)).toBe("17.5%");
  });
});
