import { describe, expect, it } from "vitest";

import { canInviteAgain } from "./invitationRules";

type Params = Parameters<typeof canInviteAgain>[0];

const pendingAccount: Params = {
  email: "new@agency.test",
  disabledRequested: false,
  staffMember: { email: "new@agency.test", disabled: false },
  authUser: { email: "new@agency.test" },
};

describe("canInviteAgain", () => {
  it("allows an account its owner has never used", () => {
    expect(canInviteAgain(pendingAccount)).toBe(true);
  });

  it.each<[string, Partial<Params>]>([
    [
      "a confirmed account",
      {
        authUser: {
          email: "new@agency.test",
          email_confirmed_at: "2026-01-01T00:00:00Z",
        },
      },
    ],
    [
      "an account already signed in",
      {
        authUser: {
          email: "new@agency.test",
          last_sign_in_at: "2026-01-01T00:00:00Z",
        },
      },
    ],
    [
      "a banned auth user",
      {
        authUser: {
          email: "new@agency.test",
          banned_until: "2036-01-01T00:00:00Z",
        },
      },
    ],
    [
      "a disabled staff member",
      { staffMember: { email: "new@agency.test", disabled: true } },
    ],
    ["a request for a disabled account", { disabledRequested: true }],
    [
      "an address that is not the staff member's main one",
      { staffMember: { email: "other@agency.test", disabled: false } },
    ],
  ])("refuses %s", (_, change) => {
    expect(canInviteAgain({ ...pendingAccount, ...change })).toBe(false);
  });
});
