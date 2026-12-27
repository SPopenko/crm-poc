import { describe, it, expect } from "vitest";
import { getStaffErrorNotification } from "./staffErrorNotification";

describe("getStaffErrorNotification", () => {
  it("names the address rejected as already taken", () => {
    expect(
      getStaffErrorNotification(
        Object.assign(new Error("Secondary email already used"), {
          code: "secondary_email_taken",
          email: "shared@x.com",
        }),
      ),
    ).toEqual({
      message: "crm.profile.secondary_email_taken",
      args: { email: "shared@x.com" },
    });
  });

  it("names the address rejected as malformed", () => {
    expect(
      getStaffErrorNotification(
        Object.assign(new Error("Invalid secondary email"), {
          code: "invalid_secondary_email",
          email: "not-an-email",
        }),
      ),
    ).toEqual({
      message: "crm.profile.secondary_email_invalid",
      args: { email: "not-an-email" },
    });
  });

  it("falls back to the generic message for an unknown code", () => {
    expect(
      getStaffErrorNotification(
        Object.assign(new Error("boom"), { code: "something_else" }),
      ).message,
    ).toBe("crm.profile.update_error");
  });

  it("falls back to the generic message for an error carrying no code", () => {
    expect(getStaffErrorNotification(new Error("boom")).message).toBe(
      "crm.profile.update_error",
    );
  });

  it("does not throw when there is no error object at all", () => {
    expect(getStaffErrorNotification(undefined)).toEqual({
      message: "crm.profile.update_error",
      args: { email: "" },
    });
  });

  it("says how to send an invitation that failed", () => {
    expect(
      getStaffErrorNotification(
        Object.assign(new Error("Failed to send invitation mail"), {
          code: "invitation_not_sent",
        }),
        "resources.staff.create.error",
      ).message,
    ).toBe("crm.profile.invitation_not_sent");
  });

  it("names the address that is already the main one", () => {
    expect(
      getStaffErrorNotification(
        Object.assign(new Error("already primary"), {
          code: "secondary_email_is_primary",
          email: "me@corp.com",
        }),
      ),
    ).toEqual({
      message: "crm.profile.secondary_email_is_primary",
      args: { email: "me@corp.com" },
    });
  });

  it("reports the cap without needing an address", () => {
    expect(
      getStaffErrorNotification(
        Object.assign(new Error("too many"), {
          code: "too_many_secondary_emails",
        }),
      ).message,
    ).toBe("crm.profile.too_many_secondary_emails");
  });

  it("keeps the server reason when the caller passes it as fallback", () => {
    expect(
      getStaffErrorNotification(
        new Error("Password should be at least 6 characters"),
        "Password should be at least 6 characters",
      ).message,
    ).toBe("Password should be at least 6 characters");
  });

  it("uses the caller's fallback so admin pages keep their own wording", () => {
    expect(
      getStaffErrorNotification(
        new Error("boom"),
        "resources.staff.create.error",
      ).message,
    ).toBe("resources.staff.create.error");
  });

  it("keeps the specific message over the caller's fallback", () => {
    expect(
      getStaffErrorNotification(
        Object.assign(new Error("taken"), {
          code: "email_taken",
          email: "dup@x.com",
        }),
        "resources.staff.create.error",
      ),
    ).toEqual({
      message: "crm.profile.email_taken",
      args: { email: "dup@x.com" },
    });
  });
});
