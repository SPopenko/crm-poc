import { describe, expect, it } from "vitest";

import type { Contact } from "../../types";
import {
  findDuplicateMatches,
  getDuplicateReasons,
  hasDuplicateKeys,
} from "./duplicateMatching";

const existing = {
  id: 10,
  first_name: "Hélène",
  last_name: "Dupont",
  email_jsonb: [{ email: "Helene.Dupont@Acme.fr", type: "Work" }],
  phone_jsonb: [{ number: "+44 20 7946 0958", type: "Work" }],
  linkedin_url: "https://www.linkedin.com/in/helene-dupont/",
} as unknown as Contact;

describe("getDuplicateReasons", () => {
  it("matches the same email whatever its case and spacing", () => {
    const reasons = getDuplicateReasons(
      { email_jsonb: [{ email: " helene.dupont@acme.fr ", type: "Home" }] },
      existing,
    );

    expect(reasons).toEqual(["email"]);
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

  it("matches the same LinkedIn profile with or without protocol, www or query", () => {
    const reasons = getDuplicateReasons(
      { linkedin_url: "linkedin.com/in/Helene-Dupont?trk=profile" },
      existing,
    );

    expect(reasons).toEqual(["linkedin"]);
  });

  it("matches the full name ignoring accents, case and extra spaces", () => {
    const reasons = getDuplicateReasons(
      { first_name: "  helene", last_name: "DUPONT " },
      existing,
    );

    expect(reasons).toEqual(["name"]);
  });

  it("does not flag a shared first name alone", () => {
    const reasons = getDuplicateReasons({ first_name: "Hélène" }, existing);

    expect(reasons).toEqual([]);
  });

  it("lists every shared key", () => {
    const reasons = getDuplicateReasons(existing, existing);

    expect(reasons).toEqual(["email", "phone", "linkedin", "name"]);
  });
});

describe("findDuplicateMatches", () => {
  const other = {
    id: 11,
    first_name: "Paul",
    last_name: "Martin",
    email_jsonb: [{ email: "paul@acme.fr", type: "Work" }],
    phone_jsonb: [],
  } as unknown as Contact;

  it("returns only the records that share a key, with the reasons", () => {
    const matches = findDuplicateMatches(
      { email_jsonb: [{ email: "paul@acme.fr", type: "Work" }] },
      [existing, other],
    );

    expect(matches).toEqual([{ contact: other, reasons: ["email"] }]);
  });

  it("leaves out the record being edited", () => {
    const matches = findDuplicateMatches(existing, [existing], existing.id);

    expect(matches).toEqual([]);
  });
});

describe("hasDuplicateKeys", () => {
  it("is false while the form holds nothing to compare", () => {
    expect(
      hasDuplicateKeys({
        first_name: "Ann",
        email_jsonb: [{ email: "", type: "Work" }],
      }),
    ).toBe(false);
  });
});
