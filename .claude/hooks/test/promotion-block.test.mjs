// Runs the Stage B shell block exactly as merger.md gives it to the merger.

import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, test } from "vitest";

const HERE = dirname(fileURLToPath(import.meta.url));
const MERGER = readFileSync(
  join(HERE, "..", "..", "agents", "merger.md"),
  "utf8",
);
const BLOCK = MERGER.slice(MERGER.indexOf("### PROMOTION"))
  .split("```bash\n")[1]
  .split("```")[0]
  .replaceAll("<SESSION_SHORT_ID>", "ab12cd34");

let repo;
afterEach(() => rmSync(repo, { recursive: true, force: true }));

const setup = () => {
  repo = mkdtempSync(join(tmpdir(), "promotion-block-"));
  const git = (...a) =>
    spawnSync("git", ["-C", repo, ...a], { encoding: "utf8" }).stdout.trim();
  git("init", "-q", "-b", "work");
  git("config", "user.email", "t@t.t");
  git("config", "user.name", "t");
  writeFileSync(join(repo, "a.txt"), "a\n");
  writeFileSync(join(repo, "MEMORY.md"), "m\n");
  // the block takes its lock through this script of the project
  mkdirSync(join(repo, ".claude", "scripts"), { recursive: true });
  copyFileSync(
    join(HERE, "..", "..", "scripts", "with-lock.sh"),
    join(repo, ".claude", "scripts", "with-lock.sh"),
  );
  git("add", ".");
  git("commit", "-qm", "seed");
  git("config", "sessionbase.ab12cd34.branch", "work");
  git("checkout", "-qb", "session/ab12cd34");
  writeFileSync(join(repo, "b.txt"), "b\n");
  git("add", ".");
  git("commit", "-qm", "session work");
  git("checkout", "-q", "work");
  const promote = () =>
    spawnSync("bash", ["-c", BLOCK], {
      encoding: "utf8",
      env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
    });
  return { git, promote };
};

describe("merger.md promotion block", () => {
  test("merges the session branch into its base branch", () => {
    const { git, promote } = setup();
    expect(promote().status).toBe(0);
    expect(git("log", "-1", "--format=%s")).toBe("merge(session): ab12cd34");
  });

  test("stops without touching uncommitted work in the project folder", () => {
    const { promote } = setup();
    writeFileSync(join(repo, "a.txt"), "unsaved edit\n");
    expect(promote().status).toBe(5);
    expect(readFileSync(join(repo, "a.txt"), "utf8")).toBe("unsaved edit\n");
  });

  test("keeps an uncommitted MEMORY.md and still promotes", () => {
    const { promote } = setup();
    writeFileSync(join(repo, "MEMORY.md"), "m\nnote\n");
    expect(promote().status).toBe(0);
    expect(readFileSync(join(repo, "MEMORY.md"), "utf8")).toBe("m\nnote\n");
  });
});
