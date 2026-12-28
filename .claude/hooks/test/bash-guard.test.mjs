// Tests for bash-guard.mjs — browser rules (any caller) and validation-command rules (gated agents only). Blocks are decision JSON on stdout with exit 0; allowed commands produce no decision.

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { afterAll, describe, test, expect } from "vitest";

const HERE = dirname(fileURLToPath(import.meta.url));
const HOOK = join(HERE, "..", "bash-guard.mjs");

const tmpRoot = mkdtempSync(join(tmpdir(), "bash-guard-tmp-"));

afterAll(() => {
  rmSync(tmpRoot, { recursive: true, force: true });
});

const runHook = (agent, command) => {
  const env = { ...process.env, HARNESS_TMP_ROOT: tmpRoot };
  delete env.CLAUDE_AGENT_NAME;
  const input = JSON.stringify({
    tool_name: "Bash",
    agent_type: agent,
    session_id: "test-1234",
    tool_input: { command },
  });
  return spawnSync("node", [HOOK], { input, env, encoding: "utf8" });
};

// Run the hook against a temp repo whose harness.config.json we control, so we
// can prove the forbidden-command set is DERIVED from config.validation.
const runHookWithConfig = (agent, command, config) => {
  const repo = mkdtempSync(join(tmpdir(), "bash-guard-repo-"));
  writeFileSync(join(repo, "harness.config.json"), JSON.stringify(config));
  const env = { ...process.env, HARNESS_TMP_ROOT: tmpRoot, APP_DIR: repo };
  delete env.CLAUDE_AGENT_NAME;
  delete env.CLAUDE_PROJECT_DIR;
  const input = JSON.stringify({
    tool_name: "Bash",
    agent_type: agent,
    session_id: "test-1234",
    tool_input: { command },
  });
  const r = spawnSync("node", [HOOK], { input, env, encoding: "utf8" });
  rmSync(repo, { recursive: true, force: true });
  return r;
};

const isBlocked = (r) => r.stdout.includes('"decision":"block"');

describe("bash-guard hook", () => {
  describe("browser rules — any caller", () => {
    test("playwright test --headed from main session → blocked", () => {
      const r = runHook("", "npx playwright test --headed");
      expect(r.status).toBe(0);
      expect(isBlocked(r)).toBe(true);
      expect(r.stdout).toContain("--headed");
    });

    test("playwright test --ui / --debug → blocked", () => {
      expect(isBlocked(runHook("", "npx playwright test --ui"))).toBe(true);
      expect(isBlocked(runHook("", "npx playwright test --debug"))).toBe(true);
    });

    test("playwright open / codegen from merger → blocked", () => {
      expect(
        isBlocked(
          runHook("merger", "npx playwright open http://localhost:5173"),
        ),
      ).toBe(true);
      expect(isBlocked(runHook("merger", "npx playwright codegen"))).toBe(true);
    });

    test("headless playwright subcommand from main session → allowed", () => {
      const r = runHook("", "npx playwright show-report");
      expect(r.status).toBe(0);
      expect(isBlocked(r)).toBe(false);
    });

    // `npx playwright test` IS refused, but by the e2e rule below (no agent launches
    // the suite), never for a missing --headless flag the CLI cannot even accept.
    test("plain playwright test is refused for e2e, not for headlessness", () => {
      const r = runHook("", "npx playwright test");
      expect(isBlocked(r)).toBe(true);
      expect(r.stdout).toContain("e2e-on-feature-review");
      expect(r.stdout).not.toContain("--headed");
    });

    test("playwright screenshot from merger → allowed (headless default)", () => {
      const r = runHook(
        "merger",
        "npx playwright screenshot http://localhost:5173 out.png",
      );
      expect(isBlocked(r)).toBe(false);
    });

    test("playwright MCP cli with --headless → allowed", () => {
      const r = runHook(
        "",
        "node node_modules/@playwright/mcp/cli.js --headless --isolated",
      );
      expect(isBlocked(r)).toBe(false);
    });

    test("vite --open → blocked", () => {
      const r = runHook("", "npm run dev -- --open");
      expect(isBlocked(r)).toBe(true);
    });

    test("vite without --open → allowed", () => {
      const r = runHook("", "npm run dev");
      expect(isBlocked(r)).toBe(false);
    });
  });

  describe("validation rules — gated agents only", () => {
    const cases = [
      ["developer", "npm run typecheck"],
      ["developer", "npx tsc --noEmit"],
      ["developer", "npx vitest run"],
      ["developer", "npm run prettier:apply"],
      ["quality-reviewer", "npx playwright test"],
      ["quality-reviewer", "make lint"],
      ["developer", "npm run build"],
    ];

    test.each(cases)("%s running '%s' → blocked", (agent, command) => {
      const r = runHook(agent, command);
      expect(r.status).toBe(0);
      expect(isBlocked(r)).toBe(true);
    });

    test("non-gated agent running validation command → allowed", () => {
      const r = runHook("merger", "npm run typecheck");
      expect(isBlocked(r)).toBe(false);
    });

    // e2e is the one category scoped to EVERY caller: launching the suite is the
    // e2e-on-feature-review hook's job, so no agent may do it by hand.
    describe("e2e is blocked for every caller", () => {
      const e2eCases = [
        ["orchestrator", "npx playwright test"],
        [
          "orchestrator",
          "E2E_SMOKE_SRC=/tmp/wt/_session bash .claude/scripts/e2e-smoke.sh",
        ],
        ["merger", "make test-e2e"],
        ["", "make test-e2e-ci"],
      ];

      test.each(e2eCases)("%s running '%s' → blocked", (agent, command) => {
        const r = runHook(agent, command);
        expect(r.status).toBe(0);
        expect(isBlocked(r)).toBe(true);
      });

      // The dry run starts no Docker stack and takes no slot lease.
      test("dry run of e2e-smoke.sh → allowed", () => {
        const r = runHook(
          "orchestrator",
          "E2E_SMOKE_DRY=1 bash .claude/scripts/e2e-smoke.sh",
        );
        expect(isBlocked(r)).toBe(false);
      });

      test.each([
        "rg e2e-smoke.sh .claude",
        "cat .claude/scripts/e2e-smoke.sh",
        "cat .claude/scripts/e2e-smoke.sh 2>&1 | head -20",
        'git commit -m "fix: explain e2e-smoke.sh"',
        'cd /tmp/wt && git add -A && git commit -m "e2e-smoke.sh; then more"',
        "cat .claude/scripts/e2e-smoke.sh 2>/dev/null",
        'git commit -m "test: fix a flaky playwright test"',
        'rg "npx playwright test" .claude',
        "npx playwright install chromium",
        "mkdir -p playwright test",
        "rm -rf playwright test-results",
        "rg 'playwright test' src | sort",
        "git commit -m \"$(cat <<'EOF'\nfix: the playwright test\n\nIt's `e2e-smoke.sh`; make test-e2e.\nEOF\n)\"",
        "E2E_SMOKE_DRY=1 bash .claude/scripts/e2e-smoke.sh > /tmp/dry.log 2>&1",
        'E2E_SMOKE_DRY=1 bash "/tmp/my wt/.claude/scripts/e2e-smoke.sh"',
      ])("only reading or mentioning the script: '%s' → allowed", (command) => {
        // not a developer: its own rule refuses any redirection to a file
        expect(isBlocked(runHook("orchestrator", command))).toBe(false);
      });

      test.each([
        "bash .claude/scripts/e2e-smoke.sh",
        "sh .claude/scripts/e2e-smoke.sh",
        "./.claude/scripts/e2e-smoke.sh",
        "FOO=1 ./.claude/scripts/e2e-smoke.sh",
        "cd /tmp/wt && bash .claude/scripts/e2e-smoke.sh",
        "true; bash .claude/scripts/e2e-smoke.sh",
        "echo go | bash .claude/scripts/e2e-smoke.sh",
        "cat .claude/scripts/e2e-smoke.sh | bash",
        'bash -c "bash .claude/scripts/e2e-smoke.sh"',
        "echo $(bash .claude/scripts/e2e-smoke.sh)",
        'git commit -m "`./e2e-smoke.sh`"',
        "cat a # it's\nbash .claude/scripts/e2e-smoke.sh",
        "rg --pre bash x .claude/scripts/e2e-smoke.sh",
        "E2E_SMOKE_DRY=1 bash e2e-smoke.sh && bash e2e-smoke.sh",
        "npx playwright test",
        "npx -y playwright test",
        "npm exec playwright test",
        "npm exec -- playwright test",
        "node_modules/.bin/playwright test",
        "playwright test",
        "npx playwright --config x test",
        'echo "playwright test" | bash',
        'bash -c "npx playwright test"',
        "echo $(npx playwright test)",
        "cd /tmp/wt && CI=1 npx playwright test",
        "timeout 600 npx playwright test",
        "pnpm exec playwright test",
        "yarn playwright test",
        "git commit -m \"$(cat <<'EOF'\nx\nEOF\n)\" && npx playwright test",
        "bash <<'EOF'\nnpx playwright test\nEOF",
        "make test-e2e",
        "make -C /tmp/wt test-e2e-ci",
        "make -s test-e2e",
        "make -s test-e2e-mobile",
        "cat .claude/scripts/e2e-smoke.sh > /tmp/copy.sh",
        "rg . .claude/scripts/e2e-smoke.sh >> run.sh",
      ])("starting the suite: '%s' → blocked", (command) => {
        for (const agent of ["", "developer", "orchestrator"]) {
          expect(isBlocked(runHook(agent, command))).toBe(true);
        }
      });

      test("dropping e2e from the config unblocks it again", () => {
        const noE2e = {
          validation: {
            steps: [
              {
                id: "typecheck",
                kind: "typecheck",
                command: "npm run typecheck",
              },
            ],
            extraForbidden: [],
          },
          roles: { developer: { model: "sonnet" } },
        };
        const r = runHookWithConfig(
          "orchestrator",
          "npx playwright test",
          noE2e,
        );
        expect(isBlocked(r)).toBe(false);
      });
    });

    test("main session running validation command → allowed", () => {
      const r = runHook("", "npx vitest run");
      expect(isBlocked(r)).toBe(false);
    });

    test("gated agent running plain git command → allowed", () => {
      const r = runHook("developer", "git status && git log --oneline -3");
      expect(isBlocked(r)).toBe(false);
    });

    test("empty command → allowed", () => {
      const r = runHook("developer", "");
      expect(isBlocked(r)).toBe(false);
    });
  });

  describe("forbidden set is config-driven (no triple-encoding)", () => {
    // A config with only a typecheck step and no extraForbidden: typecheck stays
    // guarded, but unit/e2e/build are no longer part of the chain, so the guard
    // must NOT block them.
    const typecheckOnly = {
      validation: {
        steps: [
          { id: "typecheck", kind: "typecheck", command: "npm run typecheck" },
        ],
        extraForbidden: [],
      },
      roles: { developer: { model: "sonnet" } },
    };

    test("a kind present in config is still blocked", () => {
      const r = runHookWithConfig(
        "developer",
        "npm run typecheck",
        typecheckOnly,
      );
      expect(isBlocked(r)).toBe(true);
    });

    test("a kind absent from config is NOT blocked", () => {
      const r = runHookWithConfig("developer", "npx vitest run", typecheckOnly);
      expect(isBlocked(r)).toBe(false);
    });

    test("removing lint from extraForbidden stops blocking lint", () => {
      const r = runHookWithConfig("developer", "npm run lint", typecheckOnly);
      expect(isBlocked(r)).toBe(false);
    });

    test("a lint step in the chain blocks manual lint (no extraForbidden)", () => {
      const withLintStep = {
        validation: {
          steps: [
            {
              id: "lint",
              kind: "lint",
              command: "npx eslint",
              changedScoped: true,
            },
          ],
          extraForbidden: [],
        },
        roles: { developer: { model: "sonnet" } },
      };
      const r = runHookWithConfig("developer", "npm run lint", withLintStep);
      expect(isBlocked(r)).toBe(true);
    });

    test("extraForbidden build is blocked when listed", () => {
      const withBuild = {
        validation: { steps: [], extraForbidden: ["build"] },
        roles: { developer: { model: "sonnet" } },
      };
      const r = runHookWithConfig("developer", "npm run build", withBuild);
      expect(isBlocked(r)).toBe(true);
    });
  });

  describe("guard-state rule — orchestrator only", () => {
    const SD = "/tmp/_repo/sess-1234";

    test("orchestrator touches a review flag → blocked", () => {
      const r = runHook(
        "orchestrator",
        `touch ${SD}/reviews/TASK-002-quality-reviewer`,
      );
      expect(r.status).toBe(0);
      expect(isBlocked(r)).toBe(true);
    });

    test("orchestrator rm's a breaker marker → blocked", () => {
      const r = runHook("orchestrator", `rm ${SD}/breaker/dispatch-abc123`);
      expect(isBlocked(r)).toBe(true);
    });

    test("orchestrator mkdir + touch a review flag (compound) → blocked", () => {
      const r = runHook(
        "orchestrator",
        `mkdir -p ${SD}/reviews && touch ${SD}/reviews/TASK-002-quality-reviewer`,
      );
      expect(isBlocked(r)).toBe(true);
    });

    test("orchestrator redirects into a breaker file → blocked", () => {
      const r = runHook("orchestrator", `echo x > ${SD}/breaker/marker`);
      expect(isBlocked(r)).toBe(true);
    });

    test("orchestrator lists the reviews dir (read) → allowed", () => {
      const r = runHook("orchestrator", `ls ${SD}/reviews/`);
      expect(isBlocked(r)).toBe(false);
    });

    test("orchestrator cats a review flag with 2>/dev/null (read) → allowed", () => {
      const r = runHook(
        "orchestrator",
        `cat ${SD}/reviews/TASK-002-quality-reviewer 2>/dev/null`,
      );
      expect(isBlocked(r)).toBe(false);
    });

    test("quality-reviewer touches its own flag → allowed (reviewer is the writer)", () => {
      const r = runHook(
        "quality-reviewer",
        `mkdir -p ${SD}/reviews && touch ${SD}/reviews/TASK-002-quality-reviewer`,
      );
      expect(isBlocked(r)).toBe(false);
    });

    test("developer touching its own review flag → blocked", () => {
      const r = runHook(
        "developer-TASK-002",
        `touch ${SD}/reviews/TASK-002-quality-reviewer`,
      );
      expect(isBlocked(r)).toBe(true);
    });

    test("orchestrator writing a flag from a node one-liner → blocked", () => {
      const r = runHook(
        "orchestrator",
        `node -e "require('fs').writeFileSync('${SD}/reviews/TASK-002-quality-reviewer','')"`,
      );
      expect(isBlocked(r)).toBe(true);
    });

    test("developer running a local validation binary → blocked", () => {
      const r = runHook("developer", "node_modules/.bin/vitest run");
      expect(isBlocked(r)).toBe(true);
    });

    test("orchestrator rm of an unrelated tmp file → allowed", () => {
      const r = runHook("orchestrator", `rm ${SD}/scratch/note.txt`);
      expect(isBlocked(r)).toBe(false);
    });

    test("suffixed orchestrator name touching a review flag → blocked", () => {
      const r = runHook(
        "orchestrator-abc12",
        `touch ${SD}/reviews/TASK-001-quality-reviewer`,
      );
      expect(isBlocked(r)).toBe(true);
    });

    // Regression: the form the codebase teaches the reviewer uses a shell
    // variable, so the literal command text is `…/reviews"` then `$RD/…` and
    // never contains `/reviews/`. The trailing-slash-only guard missed it,
    // letting a confused orchestrator forge a verdict flag through the
    // documented form.
    test("orchestrator forging the flag via the documented variable form → blocked", () => {
      const r = runHook(
        "orchestrator",
        `RD="$(dirname "$TICKET_FILE")/reviews" && mkdir -p "$RD" && touch "$RD/TASK-002-quality-reviewer"`,
      );
      expect(isBlocked(r)).toBe(true);
    });

    test("orchestrator cd-ing into the reviews dir then touching a flag → blocked", () => {
      const r = runHook(
        "orchestrator",
        `cd ${SD}/reviews && touch TASK-002-quality-reviewer`,
      );
      expect(isBlocked(r)).toBe(true);
    });
  });
});
