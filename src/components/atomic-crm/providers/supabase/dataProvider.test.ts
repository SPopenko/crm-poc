import { beforeEach, describe, expect, it, vi } from "vitest";

import { getAuthProvider } from "./authProvider";
import { getDataProvider } from "./dataProvider";

const { rpc, invoke, upload, getSession, getUser, single } = vi.hoisted(() => ({
  rpc: vi.fn(),
  invoke: vi.fn(),
  upload: vi.fn(),
  getSession: vi.fn(),
  getUser: vi.fn(),
  single: vi.fn(),
}));

const PUBLIC_URL =
  "http://localhost:54321/storage/v1/object/public/attachments/0.1.png";

vi.mock("./supabase", () => ({
  getSupabaseClient: () => ({
    rpc,
    functions: { invoke },
    auth: { getSession, getUser },
    from: () => ({ select: () => ({ match: () => ({ single }) }) }),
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

describe("staffUpdate", () => {
  const newPicture = () => ({
    src: "data:image/png;base64,iVBORw0KGgo=",
    title: "me.png",
    rawFile: new File(["x"], "me.png", { type: "image/png" }),
  });
  const sentBody = () => invoke.mock.calls[0][1].body;

  beforeEach(() => {
    vi.resetAllMocks();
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
