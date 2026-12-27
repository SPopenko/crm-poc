// @vitest-environment node
import { describe, expect, it } from "vitest";
import { splitFullName, validateApplication } from "./validate";

const TODAY = new Date("2026-12-16T10:00:00Z");

const valid = () => ({
  vacancy_id: 7,
  full_name: "José Peña",
  date_of_birth: "1994-03-12",
  phone: "+57 310 555 0142",
  citizenship: "OTHER",
  country: "co",
  document_number: "AB123456",
  email: "jose@example.com",
  preferred_role: "Network technician",
  relevant_experience: true,
  consent: true,
  language: "es",
  website: "unit.example",
  utm_source: "facebook",
});

describe("validateApplication", () => {
  it("accepts a complete foreign application and normalizes the country", () => {
    const result = validateApplication(valid(), TODAY);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.citizenship).toBe("CO");
      expect(result.value.language).toBe("es");
      expect(result.value.utmSource).toBe("facebook");
    }
  });

  it("accepts a Ukrainian application without a country", () => {
    const { country: _country, ...rest } = valid();
    const result = validateApplication(
      { ...rest, citizenship: "UA", email: "" },
      TODAY,
    );
    expect(result.ok && result.value.citizenship).toBe("UA");
  });

  it("rejects a missing consent", () => {
    const result = validateApplication({ ...valid(), consent: false }, TODAY);
    expect(!result.ok && result.errors.consent).toBe("required");
  });

  it("requires a country for non-Ukrainian citizenship", () => {
    const result = validateApplication({ ...valid(), country: "" }, TODAY);
    expect(!result.ok && result.errors.country).toBe("required");
  });

  it("rejects an impossible or too recent birth date", () => {
    expect(
      validateApplication({ ...valid(), date_of_birth: "1994-02-31" }, TODAY)
        .ok,
    ).toBe(false);
    expect(
      validateApplication({ ...valid(), date_of_birth: "2020-01-01" }, TODAY)
        .ok,
    ).toBe(false);
  });

  it("rejects an unknown language and a filled honeypot", () => {
    expect(validateApplication({ ...valid(), language: "fr" }, TODAY).ok).toBe(
      false,
    );
    expect(
      validateApplication({ ...valid(), unit_website: "http://spam" }, TODAY)
        .ok,
    ).toBe(false);
  });

  it("rejects a malformed email and phone", () => {
    const result = validateApplication(
      { ...valid(), email: "nope", phone: "abc" },
      TODAY,
    );
    expect(!result.ok && Object.keys(result.errors).sort()).toEqual([
      "email",
      "phone",
    ]);
  });
});

describe("validateApplication names", () => {
  it("rejects a name that a spreadsheet would read as a formula", () => {
    const result = validateApplication(
      { ...valid(), full_name: "=1+1 Peña" },
      TODAY,
    );
    expect(!result.ok && result.errors.full_name).toBe("invalid");
  });
});

describe("splitFullName", () => {
  it("uses the last word as the last name", () => {
    expect(splitFullName("Maria da Silva")).toEqual({
      firstName: "Maria da",
      lastName: "Silva",
    });
  });
  it("keeps a single word as the first name", () => {
    expect(splitFullName("Madonna")).toEqual({
      firstName: "Madonna",
      lastName: "",
    });
  });
});
