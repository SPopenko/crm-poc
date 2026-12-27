import type { DataProvider } from "ra-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { signFileUrls, toStoredFileUrls, withSignedFiles } from "./signedFiles";

const createSignedUrls = vi.fn(async (names: string[]) => ({
  data: names.map((path) => ({
    path,
    signedUrl: `https://db.test/storage/v1/object/sign/attachments/${path}?token=t`,
  })),
  error: null,
}));

vi.mock("./supabase", () => ({
  getSupabaseClient: () => ({
    storage: { from: () => ({ createSignedUrls }) },
  }),
}));

const stored = (name: string) =>
  `https://db.test/storage/v1/object/public/attachments/${name}`;
const signed = (name: string) =>
  `https://db.test/storage/v1/object/sign/attachments/${name}?token=t`;

beforeEach(() => {
  createSignedUrls.mockClear();
});

describe("signFileUrls", () => {
  it("makes every attached file of a record openable, however deeply nested", async () => {
    const record = {
      resume: { path: "0.1.pdf", src: stored("0.1.pdf") },
      candidateNote: { attachments: [{ src: stored("0.2.png") }] },
    };

    const result = await signFileUrls(record);

    expect(result.resume.src).toBe(signed("0.1.pdf"));
    expect(result.candidateNote.attachments[0].src).toBe(signed("0.2.png"));
    expect(record.resume.src).toBe(stored("0.1.pdf"));
  });

  it("leaves other links and data URIs as they are", async () => {
    const record = {
      avatar: { src: "data:image/svg+xml;base64,AA==" },
      website: "https://example.com/storage/v1/object/public/other/a.pdf",
      text: `see ${stored("0.3.pdf")}`,
    };

    expect(await signFileUrls(record)).toEqual(record);
    expect(createSignedUrls).not.toHaveBeenCalled();
  });

  it("leaves text it cannot read as a file name, without failing the other records", async () => {
    const records = [
      { website: stored("%") },
      { website: stored("a".repeat(5000)) },
      { resume: { src: stored("0.6.pdf") } },
    ];

    const result = await signFileUrls(records);

    expect(result[0]).toEqual(records[0]);
    expect(result[1]).toEqual(records[1]);
    expect(result[2].resume!.src).toBe(signed("0.6.pdf"));
  });
});

describe("toStoredFileUrls", () => {
  it("drops the expiring signature and keeps the uploaded file object", () => {
    const rawFile = new File(["x"], "cv.pdf");

    const result = toStoredFileUrls({
      resume: { src: signed("0.4.pdf"), rawFile },
    });

    expect(result.resume.src).toBe(stored("0.4.pdf"));
    expect(result.resume.rawFile).toBe(rawFile);
  });
});

describe("withSignedFiles", () => {
  it("never stores a signed URL, and returns openable files after a save", async () => {
    const update = vi.fn(async (_resource: string, params: any) => ({
      data: params.data,
    }));
    const provider = withSignedFiles({ update } as unknown as DataProvider);

    const { data } = await provider.update("candidates", {
      id: 1,
      data: { resume: { src: signed("0.5.pdf") } },
      previousData: { id: 1 },
    });

    expect(update.mock.calls[0][1].data.resume.src).toBe(stored("0.5.pdf"));
    expect(data.resume.src).toBe(signed("0.5.pdf"));
  });
});

describe("very deep stored data", () => {
  it("is returned instead of overflowing the stack", async () => {
    let deep: unknown = "x";
    for (let i = 0; i < 100_000; i++) deep = [deep];
    const record = { resume: deep, avatar: { src: stored("a.png") } };

    await expect(signFileUrls([record])).resolves.toMatchObject([
      { avatar: { src: signed("a.png") } },
    ]);
    expect(() => toStoredFileUrls(record)).not.toThrow();
  });
});
