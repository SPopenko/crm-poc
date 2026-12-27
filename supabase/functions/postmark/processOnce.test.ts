import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ABANDONED_AFTER_MS,
  fingerprintEmail,
  processOnce,
} from "./processOnce.ts";

type Row = {
  fingerprint: string;
  received_at: string;
  processed_at: string | null;
};
type Failures = { insert?: { code: string }; delete?: boolean };

/** A receipts table kept in memory */
const createReceipts = (failures: Failures = {}) => {
  const rows = new Map<string, Row>();
  // One query: its filters are applied when it is awaited
  const query = (apply: (matches: Row[]) => unknown) => {
    const filters: [keyof Row, string][] = [];
    const run = () =>
      apply(
        [...rows.values()].filter((row) =>
          filters.every(([column, value]) => row[column] === value),
        ),
      );
    const builder = {
      eq: (column: keyof Row, value: string) => {
        filters.push([column, value]);
        return builder;
      },
      select: () => builder,
      maybeSingle: async () => run(),
      then: (resolve: (result: unknown) => void) => resolve(run()),
    };
    return builder;
  };
  const table = {
    insert: async ({ fingerprint }: { fingerprint: string }) => {
      if (failures.insert) return { error: failures.insert };
      if (rows.has(fingerprint)) return { error: { code: "23505" } };
      rows.set(fingerprint, {
        fingerprint,
        received_at: new Date().toISOString(),
        processed_at: null,
      });
      return { error: null };
    },
    select: () =>
      query((matches) => ({ data: matches[0] ?? null, error: null })),
    update: (changes: Partial<Row>) =>
      query((matches) => {
        matches.forEach((row) =>
          rows.set(row.fingerprint, { ...row, ...changes }),
        );
        return { data: matches, error: null };
      }),
    delete: () =>
      query((matches) => {
        if (failures.delete) return { error: { code: "08006" } };
        matches.forEach((row) => rows.delete(row.fingerprint));
        return { error: null };
      }),
  };
  return { from: () => table } as unknown as Parameters<typeof processOnce>[0];
};

const deliver = (
  client: Parameters<typeof processOnce>[0],
  write: () => Response,
) => processOnce(client, async (claim) => (await claim("email-1")) ?? write());

describe("processOnce", () => {
  afterEach(() => vi.useRealTimers());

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
    const client = createReceipts({ insert: { code: "08006" } });
    let writes = 0;

    const response = await deliver(client, () => {
      writes += 1;
      return new Response("OK");
    });

    expect(response.status).toBe(500);
    expect(writes).toBe(0);
  });

  it("does not acknowledge a delivery while the first one is running", async () => {
    const client = createReceipts();
    let second: Response | undefined;

    await processOnce(client, async (claim) => {
      await claim("email-1");
      second = await deliver(client, () => new Response("OK"));
      return new Response("OK");
    });

    expect(second?.status).toBe(503);
  });

  it("processes an email whose failed record could not be dropped", async () => {
    vi.useFakeTimers();
    const client = createReceipts({ delete: true });
    await deliver(client, () => new Response("down", { status: 500 }));

    const tooSoon = await deliver(client, () => new Response("OK"));
    vi.advanceTimersByTime(ABANDONED_AFTER_MS + 1);
    const later = await deliver(client, () => new Response("OK"));

    expect(tooSoon.status).toBe(503);
    expect(await later.text()).toBe("OK");
  });
});

describe("fingerprintEmail", () => {
  const email: Parameters<typeof fingerprintEmail>[0] = [
    "jane@example.com",
    "Thu, 5 Mar 2026 10:41:26 +0100",
    "Hello",
    "Body",
    ["john@acme.test"],
    [],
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

  it("differs for other recipients", async () => {
    const other = [...email] as typeof email;
    other[4] = ["jane@acme.test"];

    expect(await fingerprintEmail(other)).not.toBe(
      await fingerprintEmail(email),
    );
  });
});
