import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import { createRpcRecruitingMethods, rpcInUserTimeZone } from "./recruitingRpc";

describe("recruiting database functions", () => {
  it("runs a vacancy closure in the user's time zone", async () => {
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

    expect(sent[0].get("Prefer")).toBe(
      `timezone=${Intl.DateTimeFormat().resolvedOptions().timeZone}`,
    );
  });
});
