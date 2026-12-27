import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const SCRIPT = new URL("../apply-migrations.mjs", import.meta.url).pathname;

describe("apply-migrations", () => {
  test("fails at once when the supabase CLI fails, without waiting for the API", () => {
    const dir = mkdtempSync(join(tmpdir(), "apply-migrations-"));
    // A stand-in for npx: every supabase command fails, as it does without Docker.
    writeFileSync(
      join(dir, "npx"),
      "#!/bin/sh\necho 'Error: no Docker'\nexit 1\n",
    );
    chmodSync(join(dir, "npx"), 0o755);

    const r = spawnSync("node", [SCRIPT], {
      encoding: "utf8",
      env: { ...process.env, APP_DIR: dir, PATH: `${dir}:${process.env.PATH}` },
      timeout: 20000,
    });
    rmSync(dir, { recursive: true, force: true });

    expect(r.status).toBe(1);
    expect(r.stderr).toContain("failed");
  });
});
