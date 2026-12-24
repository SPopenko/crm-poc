import { describe, expect, it } from "vitest";

import { canAccess } from "./canAccess";

describe("canAccess", () => {
  it("lets only an administrator delete a unit", () => {
    const deleteUnit = { resource: "companies", action: "delete" };

    expect(canAccess("admin", deleteUnit)).toBe(true);
    expect(canAccess("user", deleteUnit)).toBe(false);
  });

  it("lets only an administrator delete a candidate", () => {
    const deleteCandidate = { resource: "contacts", action: "delete" };

    expect(canAccess("admin", deleteCandidate)).toBe(true);
    expect(canAccess("user", deleteCandidate)).toBe(false);
  });

  it("still lets a recruiter edit a unit", () => {
    expect(canAccess("user", { resource: "companies", action: "edit" })).toBe(
      true,
    );
  });
});
