import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getAuthProvider } from "./authProvider";

const { signOut, select, getSession, getUser } = vi.hoisted(() => ({
  signOut: vi.fn(),
  select: vi.fn(),
  getSession: vi.fn(),
  getUser: vi.fn(),
}));

vi.mock("./supabase", () => ({
  getSupabaseClient: () => ({
    auth: { signOut, getSession, getUser },
    from: () => ({ select }),
  }),
}));

describe("Supabase session isolation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.removeItem("RaStore.auth.is_initialized");
    localStorage.removeItem("RaStore.auth.current_staff_member");
    signOut.mockResolvedValue({ error: null });
    select.mockResolvedValue({ data: [{ is_initialized: 0 }] });
  });

  it("logs out only the browser session and clears the identity cache", async () => {
    localStorage.setItem("RaStore.auth.is_initialized", "true");
    localStorage.setItem("RaStore.auth.current_staff_member", '{"id":1}');

    await getAuthProvider().logout({});

    expect(signOut).toHaveBeenCalledExactlyOnceWith({ scope: "local" });
    expect(localStorage.getItem("RaStore.auth.is_initialized")).toBeNull();
    expect(
      localStorage.getItem("RaStore.auth.current_staff_member"),
    ).toBeNull();
  });

  it("propagates logout errors", async () => {
    const error = new Error("Sign-out failed");
    signOut.mockResolvedValue({ error });

    await expect(getAuthProvider().logout({})).rejects.toBe(error);
    expect(signOut).toHaveBeenCalledExactlyOnceWith({ scope: "local" });
  });

  it("preserves other sessions when redirecting an uninitialized CRM to signup", async () => {
    await expect(getAuthProvider().checkAuth({})).rejects.toEqual({
      redirectTo: "/sign-up",
      message: false,
    });

    expect(signOut).toHaveBeenCalledExactlyOnceWith({ scope: "local" });
  });
});

describe("Tokens in the page address", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.setItem("RaStore.auth.is_initialized", "true");
    window.history.replaceState(
      null,
      "",
      "#/candidates?type=recovery&access_token=a&refresh_token=r",
    );
  });
  afterEach(() => {
    window.history.replaceState(null, "", window.location.pathname);
  });

  it("do not redirect or sign out a signed-in person", async () => {
    getSession.mockResolvedValue({ data: { session: {} } });

    await expect(getAuthProvider().checkAuth({})).resolves.toBeUndefined();
    expect(signOut).not.toHaveBeenCalled();
  });

  it("do not count as being signed in", async () => {
    getSession.mockResolvedValue({ data: { session: null } });

    await expect(getAuthProvider().checkAuth({})).rejects.toBeUndefined();
  });

  it("names both accounts when a link is for someone else", async () => {
    getUser.mockResolvedValue({
      data: { user: { id: "u2", email: "b@x.test" } },
      error: null,
    });
    getSession.mockResolvedValue({
      data: { session: { user: { id: "u1", email: "a@x.test" } } },
    });

    await expect(
      getAuthProvider().getSetPasswordAccounts("a"),
    ).resolves.toEqual({ email: "b@x.test", signedInAs: "a@x.test" });
  });
});
