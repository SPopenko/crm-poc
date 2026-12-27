import { describe, expect, it } from "vitest";
import { getSecretKey } from "./secretKey.ts";

const readFrom = (env: Record<string, string>) => (name: string) => env[name];

describe("getSecretKey", () => {
  it("uses the default secret key", () => {
    const env = {
      SUPABASE_SECRET_KEYS: JSON.stringify({ default: "sb_secret_new" }),
      SUPABASE_SERVICE_ROLE_KEY: "legacy",
    };

    expect(getSecretKey(readFrom(env))).toBe("sb_secret_new");
  });

  it("falls back to the service role key when there are no secret keys", () => {
    expect(
      getSecretKey(readFrom({ SUPABASE_SERVICE_ROLE_KEY: "legacy" })),
    ).toBe("legacy");
  });
});
