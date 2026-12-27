import { beforeEach, describe, expect, it, vi } from "vitest";

import { ConfigurationConflictError } from "../commons/configurationRecord";
import { getAuthProvider } from "./authProvider";
import { getDataProvider } from "./dataProvider";

const { rpc, from, invoke, upload, getSession, getUser, single } = vi.hoisted(
  () => ({
    from: vi.fn(),
    rpc: vi.fn(),
    invoke: vi.fn(),
    upload: vi.fn(),
    getSession: vi.fn(),
    getUser: vi.fn(),
    single: vi.fn(),
  }),
);

const PUBLIC_URL =
  "http://localhost:54321/storage/v1/object/public/attachments/0.1.png";

vi.mock("./supabase", () => ({
  getSupabaseClient: () => ({
    rpc,
    functions: { invoke },
    auth: { getSession, getUser },
    from,
    storage: {
      from: () => ({
        upload,
        getPublicUrl: () => ({ data: { publicUrl: PUBLIC_URL } }),
      }),
    },
  }),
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

describe("staffUpdate", () => {
  const newPicture = () => ({
    src: "data:image/png;base64,iVBORw0KGgo=",
    title: "me.png",
    rawFile: new File(["x"], "me.png", { type: "image/png" }),
  });
  const sentBody = () => invoke.mock.calls[0][1].body;

  beforeEach(() => {
    vi.resetAllMocks();
    from.mockReturnValue({ select: () => ({ match: () => ({ single }) }) });
    invoke.mockResolvedValue({ data: { data: { id: 1 } }, error: null });
    upload.mockResolvedValue({ error: null });
  });

  it("uploads a new picture and sends its stored URL, leaving the form value alone", async () => {
    const avatar = newPicture();
    const original = { ...avatar };

    await getDataProvider().staffUpdate(1, { avatar });

    expect(upload).toHaveBeenCalledTimes(1);
    expect(sentBody().avatar.src).toBe(PUBLIC_URL);
    expect(avatar).toEqual(original);
  });

  it("does not call the users function when the upload fails", async () => {
    upload.mockResolvedValue({ error: new Error("refused") });

    await expect(
      getDataProvider().staffUpdate(1, { avatar: newPicture() }),
    ).rejects.toThrow("Failed to upload attachment");
    expect(invoke).not.toHaveBeenCalled();
  });

  it("sends null to remove the picture", async () => {
    await getDataProvider().staffUpdate(1, { avatar: null });

    expect(sentBody().avatar).toBeNull();
  });

  it("lets the next identity read see the change", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    getSession.mockResolvedValue({
      data: { session: { user: { id: "u1" } } },
      error: null,
    });
    single.mockResolvedValue({
      data: { id: 1, first_name: "John", last_name: "Doe" },
      error: null,
    });
    const { getIdentity } = getAuthProvider();
    await getIdentity!();
    single.mockResolvedValue({
      data: { id: 1, first_name: "Jane", last_name: "Doe" },
      error: null,
    });

    await getDataProvider().staffUpdate(1, { first_name: "Jane" });

    await expect(getIdentity!()).resolves.toMatchObject({
      fullName: "Jane Doe",
    });
  });
});
