import { describe, expect, it, vi } from "vitest";

import { ConfigurationConflictError } from "../commons/configurationRecord";
import { getDataProvider } from "./dataProvider";

const rpc = vi.fn();
const from = vi.fn();

vi.mock("./supabase", () => ({
  getSupabaseClient: () => ({ rpc, from }),
}));

// Hoisted: config is read once, when the imports above load.
vi.hoisted(() => {
  window._atomicCrmConfig = {
    supabaseUrl: "http://localhost:54321",
    supabasePublishableKey: "test-key",
  };
});

describe("globalSearch", () => {
  it("rejects with the HTTP status so an expired session logs out", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "PGRST303", message: "JWT expired" },
      status: 401,
    });

    await expect(
      getDataProvider().globalSearch("acme", ["units"], 10),
    ).rejects.toMatchObject({ status: 401 });
  });
});

/** A query builder recording its filters and answering with this result */
const query = (result: object) => {
  const builder = {
    select: vi.fn(() => builder),
    update: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    single: vi.fn(async () => result),
    maybeSingle: vi.fn(async () => result),
  };
  return builder;
};

describe("updateConfiguration", () => {
  const config = { currency: "UAH" } as never;

  it("checks the version in the update itself and returns the new one", async () => {
    const update = query({ data: { config, xmin: "8" }, error: null });
    from.mockReset().mockReturnValueOnce(update);

    const saved = await getDataProvider().updateConfiguration(config, "7");

    expect(saved).toEqual({ config, version: "8" });
    expect(update.eq).toHaveBeenCalledWith("xmin", "7");
    expect(from).toHaveBeenCalledTimes(1);
  });

  it("reports a conflict when the stored version changed", async () => {
    from
      .mockReset()
      .mockReturnValueOnce(query({ data: null, error: null }))
      .mockReturnValueOnce(query({ data: { config, xmin: "9" }, error: null }));

    await expect(
      getDataProvider().updateConfiguration(config, "7"),
    ).rejects.toBeInstanceOf(ConfigurationConflictError);
  });

  it("does not report a conflict when the update is not allowed", async () => {
    from
      .mockReset()
      .mockReturnValueOnce(query({ data: null, error: null }))
      .mockReturnValueOnce(query({ data: { config, xmin: "7" }, error: null }));

    const error = await getDataProvider()
      .updateConfiguration(config, "7")
      .catch((reason) => reason);

    expect(error).not.toBeInstanceOf(ConfigurationConflictError);
    expect(error.message).toBe("Not allowed to change the configuration");
    expect(error.status).toBeUndefined();
  });
});
