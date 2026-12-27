import { createClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createRpcRecruitingMethods, rpcInUserTimeZone } from "./recruitingRpc";

const closeVacancy = async () => {
  const sent: Headers[] = [];
  const client = createClient("http://localhost", "key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (_input, init) => {
        sent.push(new Headers(init?.headers));
        return new Response("{}", {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  });

  await createRpcRecruitingMethods(
    rpcInUserTimeZone(client),
  ).closeVacancyAsFilled({ vacancyId: 1 });
  return sent[0];
};

describe("recruiting database functions", () => {
  afterEach(() => vi.restoreAllMocks());

  it("runs a vacancy closure in the user's time zone", async () => {
    const headers = await closeVacancy();

    expect(headers.get("Prefer")).toBe(
      `timezone=${Intl.DateTimeFormat().resolvedOptions().timeZone}`,
    );
  });

  it.each([undefined, "Etc/Unknown"])(
    "names no time zone when the browser reports %s",
    async (timeZone) => {
      const options = Intl.DateTimeFormat().resolvedOptions();
      vi.spyOn(
        Intl.DateTimeFormat.prototype,
        "resolvedOptions",
      ).mockReturnValue({ ...options, timeZone: timeZone as string });

      const headers = await closeVacancy();

      expect(headers.has("Prefer")).toBe(false);
    },
  );
});
