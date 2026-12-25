import { describe, expect, it } from "vitest";
import { findForbiddenChange } from "./profileRules";

const recruiter = {
  isAdministrator: false,
  emailChanged: false,
  secondaryEmails: undefined,
  currentSecondaryEmails: ["a@example.com"],
};

describe("findForbiddenChange", () => {
  it("refuses a recruiter changing their own login email", () => {
    const result = findForbiddenChange({ ...recruiter, emailChanged: true });

    expect(result?.code).toBe("email_change_forbidden");
  });

  it("refuses a recruiter adding a secondary email", () => {
    const result = findForbiddenChange({
      ...recruiter,
      secondaryEmails: ["a@example.com", "b@example.com"],
    });

    expect(result?.code).toBe("secondary_email_change_forbidden");
  });

  it("lets a recruiter remove a secondary email", () => {
    const result = findForbiddenChange({ ...recruiter, secondaryEmails: [] });

    expect(result).toBeUndefined();
  });

  it("lets an administrator change both", () => {
    const result = findForbiddenChange({
      ...recruiter,
      isAdministrator: true,
      emailChanged: true,
      secondaryEmails: ["b@example.com"],
    });

    expect(result).toBeUndefined();
  });
});
