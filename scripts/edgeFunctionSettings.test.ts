import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Set by Supabase itself, or for local development only
const PLATFORM_PROVIDED = [
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_DB_URL",
  "SB_JWT_ISSUER",
];

const fromRoot = (file: string) =>
  path.resolve(import.meta.dirname, "..", file);

const settingsRead = () => {
  const directory = fromRoot("supabase/functions");
  return readdirSync(directory, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
    .flatMap((file) => [
      ...readFileSync(path.join(directory, file), "utf8").matchAll(
        /Deno\.env\.get\(\s*["'`](\w+)/g,
      ),
    ])
    .map((match) => match[1]);
};

const settingsDocumented = () => {
  const guide = readFileSync(
    fromRoot("doc/src/content/docs/developers/supabase-configuration.mdx"),
    "utf8",
  );
  const section = guide.split("## Edge Function Settings")[1].split("\n## ")[0];
  return [...section.matchAll(/^\| `(\w+)`/gm)].map((match) => match[1]);
};

describe("edge function settings", () => {
  it("are all listed in the configuration guide", () => {
    const listed = [...settingsDocumented(), ...PLATFORM_PROVIDED];
    const read = settingsRead();

    expect(read.length).toBeGreaterThan(0);
    expect(read.filter((name) => !listed.includes(name))).toEqual([]);
  });
});
