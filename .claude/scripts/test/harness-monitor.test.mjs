// Tests for harness-monitor.mjs: it finds sessions under HARNESS_TMP_ROOT.

import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

const SCRIPT = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "harness-monitor.mjs",
);
const SESSION_ID = "1a2b3c4d-monitor-test";
const REPO = "/work/sample-repo";

let tmpRoot;

const monitor = (...args) =>
  execFileSync(process.execPath, [SCRIPT, ...args], {
    encoding: "utf8",
    env: {
      ...process.env,
      HARNESS_TMP_ROOT: tmpRoot,
      CLAUDE_PROJECT_DIR: REPO,
      HOME: tmpRoot,
    },
  });

beforeAll(() => {
  tmpRoot = mkdtempSync(join(tmpdir(), "harness-monitor-"));
  const session = join(tmpRoot, REPO.replace(/\//g, "_"), SESSION_ID);
  mkdirSync(session, { recursive: true });
  writeFileSync(
    join(session, "hooks.log"),
    "[2026-01-01T10:00:00.000Z] [validate] OK wt=/x/TASK-001\n",
  );
});

afterAll(() => rmSync(tmpRoot, { recursive: true, force: true }));

describe("harness-monitor", () => {
  test("--list shows a session found under HARNESS_TMP_ROOT", () => {
    expect(monitor("--list")).toContain(SESSION_ID);
  });

  test("--session <id> summarizes that session's hooks.log", () => {
    const output = monitor("--session", SESSION_ID);

    expect(output).toContain(`harness session ${SESSION_ID}`);
    expect(output).toContain("hooks.log: 1 events");
  });
});
