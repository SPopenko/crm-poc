import { describe, expect, it } from "vitest";
import { fingerprintEmail, processOnce } from "./processOnce.ts";

/** A receipts table kept in memory */
const createReceipts = (insertError?: { code: string }) => {
  const rows = new Set<string>();
  const client = {
    from: () => ({
      insert: async ({ fingerprint }: { fingerprint: string }) => {
        if (insertError) return { error: insertError };
        if (rows.has(fingerprint)) return { error: { code: "23505" } };
        rows.add(fingerprint);
        return { error: null };
      },
      delete: () => ({
        eq: async (_column: string, fingerprint: string) => {
          rows.delete(fingerprint);
          return { error: null };
        },
      }),
    }),
  };
  return client as unknown as Parameters<typeof processOnce>[0];
};

const deliver = (
  client: Parameters<typeof processOnce>[0],
  write: () => Response,
) => processOnce(client, async (claim) => (await claim("email-1")) ?? write());

describe("processOnce", () => {
  it("processes an email on its first delivery only", async () => {
    const client = createReceipts();
    let writes = 0;
    const write = () => {
      writes += 1;
      return new Response("OK");
    };

    await deliver(client, write);
    const second = await deliver(client, write);

    expect(second.status).toBe(200);
    expect(await second.text()).toBe("Already processed");
    expect(writes).toBe(1);
  });

  it("processes the next delivery after a server error", async () => {
    const client = createReceipts();
    await deliver(client, () => new Response("down", { status: 500 }));

    const retry = await deliver(client, () => new Response("OK"));

    expect(await retry.text()).toBe("OK");
  });

  it("processes the next delivery after an exception", async () => {
    const client = createReceipts();
    await expect(
      deliver(client, () => {
        throw new Error("upload failed");
      }),
    ).rejects.toThrow("upload failed");

    const retry = await deliver(client, () => new Response("OK"));

    expect(await retry.text()).toBe("OK");
  });

  it("keeps the record when the request is refused for good", async () => {
    const client = createReceipts();
    await deliver(client, () => new Response("partial", { status: 403 }));

    const second = await deliver(client, () => new Response("OK"));

    expect(await second.text()).toBe("Already processed");
  });

  it("writes nothing when the email cannot be recorded", async () => {
    const client = createReceipts({ code: "08006" });
    let writes = 0;

    const response = await deliver(client, () => {
      writes += 1;
      return new Response("OK");
    });

    expect(response.status).toBe(500);
    expect(writes).toBe(0);
  });
});

describe("fingerprintEmail", () => {
  const email: Parameters<typeof fingerprintEmail>[0] = [
    "jane@example.com",
    "Thu, 5 Mar 2026 10:41:26 +0100",
    "Hello",
    "Body",
  ];

  it("is the same for the same email", async () => {
    expect(await fingerprintEmail(email)).toBe(
      await fingerprintEmail([...email]),
    );
  });

  it("differs when the body differs", async () => {
    expect(await fingerprintEmail(email)).not.toBe(
      await fingerprintEmail([email[0], email[1], email[2], "Other body"]),
    );
  });
});
