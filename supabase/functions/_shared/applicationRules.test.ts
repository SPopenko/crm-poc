// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readApplicant } from "./applicationRules";

const TODAY = new Date("2026-12-16T10:00:00Z");

const valid = {
  full_name: "Ana López",
  date_of_birth: "1994-03-12",
  phone: "+380 50 123 4567",
  citizenship: "UA",
  document_number: "КВ 123456",
  consent: true,
};

const errorsOf = (answers: Record<string, unknown>) =>
  readApplicant({ ...valid, ...answers }, TODAY).errors;

describe("readApplicant", () => {
  it("accepts complete answers", () => {
    expect(errorsOf({})).toEqual({});
  });

  it("tells an empty mandatory answer from a refused one", () => {
    expect(
      errorsOf({
        full_name: " ",
        date_of_birth: "",
        phone: "",
        citizenship: "OTHER",
        country: "",
        document_number: "",
        consent: false,
      }),
    ).toEqual({
      full_name: "required",
      date_of_birth: "required",
      phone: "required",
      country: "required",
      document_number: "required",
      consent: "required",
    });
  });

  it.each([
    ["document_number", "КВ №123456"],
    ["document_number", "12.345.678"],
    ["date_of_birth", "2026-01-01"],
    ["full_name", "-Ana"],
  ])("refuses the %s %s", (field, value) => {
    expect(errorsOf({ [field]: value })).toEqual({ [field]: "invalid" });
  });
});

describe("over-long answers", () => {
  it.each([
    ["phone", "050 123 45 67  067 123 45 67"],
    ["document_number", "A".repeat(41)],
    ["full_name", "A".repeat(201)],
    ["email", `${"a".repeat(250)}@b.co`],
  ])("refuses %s instead of cutting it off", (field, value) => {
    const { errors } = readApplicant({ ...valid, [field]: value }, TODAY);
    expect(errors).toEqual({ [field]: "invalid" });
  });
});
