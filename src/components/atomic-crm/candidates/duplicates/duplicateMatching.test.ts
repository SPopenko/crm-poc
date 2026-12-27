import { describe, expect, it } from "vitest";

import type { Candidate } from "../../types";
import { sharesIdentifier } from "../../../../../supabase/functions/_shared/samePerson";
import { findDuplicateMatches, getDuplicateReasons } from "./duplicateMatching";

const existing = {
  id: 10,
  document_number: "AB 123456",
  phone_jsonb: [{ number: "+44 20 7946 0958", type: "Work" }],
} as unknown as Candidate;

describe("getDuplicateReasons", () => {
  it("matches the same document number whatever its case and separators", () => {
    expect(
      getDuplicateReasons({ document_number: "ab-123456" }, existing),
    ).toEqual(["document"]);
  });

  it("matches the same phone number written in another format", () => {
    const reasons = getDuplicateReasons(
      { phone_jsonb: [{ number: "020-7946-0958", type: "Home" }] },
      existing,
    );

    expect(reasons).toEqual(["phone"]);
  });

  it("ignores phone fragments too short to identify anyone", () => {
    const reasons = getDuplicateReasons(
      { phone_jsonb: [{ number: "0958", type: "Home" }] },
      existing,
    );

    expect(reasons).toEqual([]);
  });

  it("does not match on name or email alone", () => {
    const reasons = getDuplicateReasons(
      { first_name: "A", last_name: "B", email_jsonb: [] } as never,
      existing,
    );

    expect(reasons).toEqual([]);
  });

  it("lists every shared key", () => {
    expect(getDuplicateReasons(existing, existing)).toEqual([
      "document",
      "phone",
    ]);
  });
});

describe("findDuplicateMatches", () => {
  const other = {
    id: 11,
    document_number: "ZZ999999",
    phone_jsonb: [],
  } as unknown as Candidate;

  it("returns only the records that share a key, with the reasons", () => {
    const matches = findDuplicateMatches({ document_number: "zz 999999" }, [
      existing,
      other,
    ]);

    expect(matches).toEqual([{ candidate: other, reasons: ["document"] }]);
  });

  it("leaves out the record being edited", () => {
    expect(findDuplicateMatches(existing, [existing], existing.id)).toEqual([]);
  });
});

describe("sharesIdentifier", () => {
  it.each([
    [
      "document number",
      { document_number: "ab 123-456" },
      { document_number: "AB123456" },
    ],
    [
      "phone",
      { phone_jsonb: [{ number: "+44 20 7946 0958" }] },
      { phone_jsonb: [{ number: "020 7946 0958" }] },
    ],
    [
      "email",
      { email_jsonb: [{ email: " Ada@Example.com" }] },
      { email_jsonb: [{ email: "ada@example.com" }] },
    ],
  ])("matches on a shared %s", (_name, a, b) => {
    expect(sharesIdentifier(a as any, b as any)).toBe(true);
  });

  it("never matches on empty or missing values", () => {
    const blank = {
      document_number: "",
      phone_jsonb: [{ number: "" }],
      email_jsonb: [{ email: "  " }],
    };
    expect(sharesIdentifier(blank, blank)).toBe(false);
    expect(sharesIdentifier({}, {})).toBe(false);
  });
});
