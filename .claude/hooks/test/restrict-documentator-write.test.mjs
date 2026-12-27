// Tests for restrict-documentator-write.mjs — the documentator may write MEMORY.md only, and pass-through when inactive (vitest, Node project).

import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { describe, test, expect } from "vitest";

const HERE = dirname(fileURLToPath(import.meta.url));
const HOOK = join(HERE, "..", "restrict-documentator-write.mjs");

const baseEnv = {
  ...process.env,
  CLAUDE_PROJECT_DIR: "/app",
  CLAUDE_CONFIG_DIR: "/home/user/.claude",
};
delete baseEnv.APP_DIR;

const runHook = (envFlag, input) => {
  const env = { ...baseEnv };
  if (envFlag) env.DOCUMENTATOR_RUN = envFlag;
  else delete env.DOCUMENTATOR_RUN;
  return spawnSync("node", [HOOK], { input, env, encoding: "utf8" }).status;
};

describe("restrict-documentator-write hook", () => {
  test("non-documentator session, any path → allowed", () => {
    expect(
      runHook(
        "",
        '{"tool_name":"Edit","tool_input":{"file_path":"/app/src/App.tsx"}}',
      ),
    ).toBe(0);
  });

  test("non-documentator session, base agent path → allowed", () => {
    expect(
      runHook(
        "",
        '{"tool_name":"Write","tool_input":{"file_path":"/home/user/.claude/agents/anything.md"}}',
      ),
    ).toBe(0);
  });

  test("MEMORY.md write → allowed", () => {
    expect(
      runHook(
        "1",
        '{"tool_name":"Write","tool_input":{"file_path":"/app/MEMORY.md"}}',
      ),
    ).toBe(0);
  });

  test("documentator recognised by agent_type, source code → blocked", () => {
    expect(
      runHook(
        "",
        '{"tool_name":"Edit","agent_type":"documentator","tool_input":{"file_path":"/app/src/App.tsx"}}',
      ),
    ).toBe(2);
  });

  test.each([
    "/app/adr/ADR-0001-example.md",
    "/app/doc/src/content/docs/index.mdx",
    "/app/docs/learnings/patterns.md",
    "/app/.claude/rules/my-rule.md",
    "/home/user/.claude/settings.local.json",
    "/home/user/.claude/local/rules/my-rule.md",
  ])("%s → blocked", (file_path) => {
    expect(
      runHook(
        "1",
        JSON.stringify({ tool_name: "Write", tool_input: { file_path } }),
      ),
    ).toBe(2);
  });

  test("base agents/ write → blocked", () => {
    expect(
      runHook(
        "1",
        '{"tool_name":"Write","tool_input":{"file_path":"/home/user/.claude/agents/foo.md"}}',
      ),
    ).toBe(2);
  });

  test("base settings.json write → blocked", () => {
    expect(
      runHook(
        "1",
        '{"tool_name":"Write","tool_input":{"file_path":"/home/user/.claude/settings.json"}}',
      ),
    ).toBe(2);
  });

  test("base hooks/ write → blocked", () => {
    expect(
      runHook(
        "1",
        '{"tool_name":"Write","tool_input":{"file_path":"/home/user/.claude/hooks/foo.mjs"}}',
      ),
    ).toBe(2);
  });

  test("app source code → blocked", () => {
    expect(
      runHook(
        "1",
        '{"tool_name":"Edit","tool_input":{"file_path":"/app/src/App.tsx"}}',
      ),
    ).toBe(2);
  });

  test("worktree code → blocked", () => {
    expect(
      runHook(
        "1",
        '{"tool_name":"Edit","tool_input":{"file_path":"/app/worktrees/TASK-001/src/foo.ts"}}',
      ),
    ).toBe(2);
  });

  test("empty file_path → blocked", () => {
    expect(
      runHook("1", '{"tool_name":"Write","tool_input":{"file_path":""}}'),
    ).toBe(2);
  });

  test("missing file_path → blocked", () => {
    expect(runHook("1", '{"tool_name":"Write","tool_input":{}}')).toBe(2);
  });

  test("malformed JSON → blocked", () => {
    expect(runHook("1", "not-json{")).toBe(2);
  });

  test("MEMORY.md lookalikes → blocked", () => {
    for (const file_path of ["/app/MEMORY.md.bak", "/app/docs/MEMORY.md"]) {
      expect(
        runHook(
          "1",
          JSON.stringify({ tool_name: "Write", tool_input: { file_path } }),
        ),
      ).toBe(2);
    }
  });
});
