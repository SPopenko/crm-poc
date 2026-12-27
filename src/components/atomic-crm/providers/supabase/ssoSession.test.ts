import { beforeEach, describe, expect, it } from "vitest";

import { acceptSsoSession, markSsoStarted } from "./ssoSession";

const url = new URL("https://crm.test/");
const params = { access_token: "t" };

beforeEach(() => sessionStorage.clear());

describe("session in the page address", () => {
  it("is refused when no single sign-on was started here", () => {
    expect(acceptSsoSession(url, params)).toBe(false);
  });

  it("is taken once after a single sign-on was started", () => {
    markSsoStarted();
    expect(acceptSsoSession(url, params)).toBe(true);
    expect(acceptSsoSession(url, params)).toBe(false);
  });
});
