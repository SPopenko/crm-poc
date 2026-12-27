import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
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

  const applyWith = (npxExit, { migrationElsewhere = false } = {}) => {
    const dir = mkdtempSync(join(tmpdir(), "apply-migrations-"));
    writeFileSync(join(dir, "npx"), `#!/bin/sh\nexit ${npxExit}\n`);
    chmodSync(join(dir, "npx"), 0o755);
    // An API that answers, so the script takes the `migration up` path.
    writeFileSync(
      join(dir, "up.mjs"),
      "globalThis.fetch = async () => new Response();\n",
    );
    const git = (...a) =>
      spawnSync(
        "git",
        ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@t.t", ...a],
        {
          encoding: "utf8",
        },
      ).stdout.trim();
    git("init", "-q");
    git("commit", "-qm", "seed", "--allow-empty");
    git("branch", "session/ab12cd34");
    if (migrationElsewhere) {
      // The session has a migration that the checked out branch lacks.
      git("branch", "session-base/ab12cd34");
      git("checkout", "-q", "session/ab12cd34");
      mkdirSync(join(dir, "supabase/migrations"), { recursive: true });
      writeFileSync(join(dir, "supabase/migrations/1_a.sql"), "select 1;\n");
      git("add", "supabase");
      git("commit", "-qm", "migration");
      git("checkout", "-q", "-");
    }
    const approval = join(dir, "migration-approval.json");
    writeFileSync(approval, "{}");
    const r = spawnSync(
      "node",
      [
        "--import",
        join(dir, "up.mjs"),
        SCRIPT,
        "--session",
        "ab12cd34",
        "--approval",
        approval,
      ],
      {
        encoding: "utf8",
        env: {
          ...process.env,
          APP_DIR: dir,
          PATH: `${dir}:${process.env.PATH}`,
        },
        timeout: 20000,
      },
    );
    const result = {
      status: r.status,
      recorded: git("config", "--get", "sessionbase.ab12cd34.appliedmigration"),
      head: git("rev-parse", "HEAD"),
      approvalLeft: existsSync(approval),
    };
    rmSync(dir, { recursive: true, force: true });
    return result;
  };

  test("records a successful apply and retires the approval", () => {
    const r = applyWith(0);
    expect(r.status).toBe(0);
    expect(r.recorded).toBe(r.head);
    expect(r.approvalLeft).toBe(false);
  });

  test("refuses to apply when the checkout lacks the session migration", () => {
    const r = applyWith(0, { migrationElsewhere: true });
    expect(r.status).toBe(1);
    expect(r.recorded).toBe("");
    expect(r.approvalLeft).toBe(true);
  });

  test("records nothing and keeps the approval when the apply fails", () => {
    const r = applyWith(1);
    expect(r.status).toBe(1);
    expect(r.recorded).toBe("");
    expect(r.approvalLeft).toBe(true);
  });
});
