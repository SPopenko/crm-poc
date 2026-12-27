import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getAuthProvider, getIsInitialized } from "./authProvider";

const { signOut, select, getSession, getUser, single } = vi.hoisted(() => ({
  signOut: vi.fn(),
  select: vi.fn(),
  getSession: vi.fn(),
  getUser: vi.fn(),
  single: vi.fn(),
}));

vi.mock("./supabase", () => ({
  getSupabaseClient: () => ({
    auth: { signOut, getSession, getUser },
    from: (table: string) =>
      table === "staff"
        ? { select: () => ({ match: () => ({ single }) }) }
        : { select },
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

describe("Refused requests", () => {
  const session = { data: { session: { user: { id: "u1" } } }, error: null };
  const staffRow = { data: { id: 1, administrator: false }, error: null };
  const noRow = { data: null, error: { code: "PGRST116" } };

  beforeEach(async () => {
    vi.resetAllMocks();
    signOut.mockResolvedValue({ error: null });
    // empties the cache kept by the module
    await getAuthProvider().logout({});
    localStorage.setItem("RaStore.auth.is_initialized", "true");
    getSession.mockResolvedValue(session);
    single.mockResolvedValue(staffRow);
  });

  const primeCache = () =>
    getAuthProvider().canAccess!({ resource: "tasks", action: "list" });

  it("keeps the person signed in when their account can still be read", async () => {
    await primeCache();

    await expect(
      getAuthProvider().checkError({ status: 403 }),
    ).resolves.toBeUndefined();
    // read again, not answered from the cache
    expect(single).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["there is no session", () => getSession.mockResolvedValue({ data: {} })],
    [
      "the account is disabled although still cached",
      () => single.mockResolvedValue(noRow),
    ],
    [
      "the account cannot be read",
      () => single.mockRejectedValue(new TypeError("Failed to fetch")),
    ],
  ])("signs out on 403 when %s", async (_, breakAccount) => {
    await primeCache();
    breakAccount();

    await expect(
      getAuthProvider().checkError({ status: 403 }),
    ).rejects.toBeUndefined();
  });

  it.each([{ status: 401 }, { status: 400, name: "AuthSessionMissingError" }])(
    "signs out on %o",
    async (error) => {
      await expect(getAuthProvider().checkError(error)).rejects.toBeUndefined();
    },
  );

  it("ignores other errors", async () => {
    await expect(
      getAuthProvider().checkError({ status: 500 }),
    ).resolves.toBeUndefined();
  });
});

describe("Initialisation state", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.removeItem("RaStore.auth.is_initialized");
  });

  it("throws the error and remembers nothing when the request fails", async () => {
    const error = new Error("Failed to fetch");
    select.mockResolvedValue({ data: null, error });

    await expect(getIsInitialized()).rejects.toBe(error);
    expect(localStorage.getItem("RaStore.auth.is_initialized")).toBeNull();
  });

  it("reports a new installation when there is no user yet", async () => {
    select.mockResolvedValue({ data: [{ is_initialized: 0 }], error: null });

    await expect(getIsInitialized()).resolves.toBe(false);
  });

  it("denies access instead of throwing when the request fails", async () => {
    select.mockResolvedValue({ data: null, error: new Error("offline") });

    await expect(
      getAuthProvider().canAccess!({ resource: "tasks", action: "list" }),
    ).resolves.toBe(false);
  });
});

describe("Failed initialisation request", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.removeItem("RaStore.auth.is_initialized");
    select.mockResolvedValue({ data: null, error: new Error("unavailable") });
  });

  it("does not sign out someone who has a session", async () => {
    getSession.mockResolvedValue({ data: { session: { user: {} } } });

    await expect(getAuthProvider().checkAuth({})).resolves.toBeUndefined();
    expect(signOut).not.toHaveBeenCalled();
  });

  it("is reported to someone without a session", async () => {
    getSession.mockResolvedValue({ data: { session: null } });

    await expect(getAuthProvider().checkAuth({})).rejects.toThrow(
      "unavailable",
    );
  });
});
