import {
  buildMailtoUrl,
  buildTelUrl,
  buildWhatsAppUrl,
  getAge,
  getAvailability,
  getQuickActionUrls,
} from "./candidateProfile";

describe("getAvailability", () => {
  const today = new Date(2026, 11, 6, 15, 30);

  it("is unknown when available_from is empty", () => {
    expect(getAvailability(null, today)).toEqual({ kind: "unknown" });
    expect(getAvailability(undefined, today)).toEqual({ kind: "unknown" });
    expect(getAvailability("", today)).toEqual({ kind: "unknown" });
  });

  it("is available now when the date is today or in the past", () => {
    expect(getAvailability("2026-12-06", today)).toEqual({ kind: "now" });
    expect(getAvailability("2025-03-01", today)).toEqual({ kind: "now" });
  });

  it("is available from a future date", () => {
    expect(getAvailability("2027-01-05", today)).toEqual({
      kind: "from",
      date: "2027-01-05",
    });
  });
});

describe("quick action links", () => {
  it("builds a wa.me link with the phone's digits only", () => {
    expect(buildWhatsAppUrl("+44 (0) 7700-900 123")).toBe(
      "https://wa.me/4407700900123",
    );
  });

  it("returns no WhatsApp link for a number without digits", () => {
    expect(buildWhatsAppUrl("n/a")).toBeNull();
    expect(buildWhatsAppUrl(null)).toBeNull();
  });

  it("keeps the leading + of an international number in tel: links", () => {
    expect(buildTelUrl("+1 415-555-0100")).toBe("tel:+14155550100");
    expect(buildTelUrl("415 555 0100")).toBe("tel:4155550100");
  });

  it("builds a mailto link from a trimmed address", () => {
    expect(buildMailtoUrl(" ada@example.com ")).toBe("mailto:ada@example.com");
    expect(buildMailtoUrl("  ")).toBeNull();
  });

  it("uses the first phone and email that hold a value", () => {
    expect(
      getQuickActionUrls({
        phone_jsonb: [
          { number: "", type: "Work" },
          { number: "+33 6 12 34 56 78", type: "Home" },
        ],
        email_jsonb: [{ email: "ada@example.com", type: "Work" }],
        linkedin_url: "https://www.linkedin.com/in/ada",
      }),
    ).toEqual({
      call: "tel:+33612345678",
      whatsapp: "https://wa.me/33612345678",
      email: "mailto:ada@example.com",
      linkedin: "https://www.linkedin.com/in/ada",
    });
  });

  it("returns null links when the candidate data is missing", () => {
    expect(
      getQuickActionUrls({
        phone_jsonb: [],
        email_jsonb: [],
        linkedin_url: null,
      }),
    ).toEqual({ call: null, whatsapp: null, email: null, linkedin: null });
  });
});

describe("getAge", () => {
  const today = new Date(2026, 11, 16);

  it("counts whole years, before and after the birthday", () => {
    expect(getAge("1994-12-16", today)).toBe(32);
    expect(getAge("1994-12-17", today)).toBe(31);
  });

  it("is null for a missing or invalid date", () => {
    expect(getAge(null, today)).toBeNull();
    expect(getAge("not a date", today)).toBeNull();
    expect(getAge("2030-01-01", today)).toBeNull();
  });
});
