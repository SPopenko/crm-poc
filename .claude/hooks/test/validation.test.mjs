// Tests for lib/validation.mjs: scopedLintFiles — the pure file-selection the
// lint step feeds to eslint (extension filter + must-still-exist-on-disk).

import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, test, expect } from "vitest";
import {
  neighborTests,
  scopedLintFiles,
  timeoutPrefix,
} from "../lib/validation.mjs";

const EXT = [".ts", ".tsx", ".mjs"];

const tmpDirs = [];
const makeCwd = (files) => {
  const dir = mkdtempSync(join(tmpdir(), "scoped-lint-"));
  tmpDirs.push(dir);
  for (const f of files) writeFileSync(join(dir, f), "");
  return dir;
};

afterEach(() => {
  while (tmpDirs.length)
    rmSync(tmpDirs.pop(), { recursive: true, force: true });
});

describe("scopedLintFiles", () => {
  test("keeps only lintable extensions", () => {
    const cwd = makeCwd(["a.ts", "b.tsx", "c.mjs", "d.css", "e.sql", "f.md"]);
    expect(
      scopedLintFiles(
        ["a.ts", "b.tsx", "c.mjs", "d.css", "e.sql", "f.md"],
        cwd,
        EXT,
      ),
    ).toEqual(["a.ts", "b.tsx", "c.mjs"]);
  });

  test("drops paths that no longer exist (deleted / renamed away)", () => {
    const cwd = makeCwd(["kept.ts"]);
    expect(scopedLintFiles(["kept.ts", "gone.ts"], cwd, EXT)).toEqual([
      "kept.ts",
    ]);
  });

  test("empty change set → empty list (nothing to lint)", () => {
    const cwd = makeCwd([]);
    expect(scopedLintFiles([], cwd, EXT)).toEqual([]);
  });

  test("a diff of only non-code files → empty list", () => {
    const cwd = makeCwd(["schema.sql", "notes.md"]);
    expect(scopedLintFiles(["schema.sql", "notes.md"], cwd, EXT)).toEqual([]);
  });
});

describe("timeoutPrefix", () => {
  const dirs = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  const which = (name) =>
    spawnSync("bash", ["-c", `command -v ${name}`], {
      encoding: "utf8",
    }).stdout.trim();
  const run = (env) =>
    spawnSync(which("bash"), ["-c", `${timeoutPrefix(1)} sleep 5`], { env });

  test("stops a command that outlives the limit", () => {
    // 124 from timeout(1), 142 from the perl fallback (macOS)
    expect([124, 142]).toContain(run(process.env).status);
  });

  test("still enforces the limit where timeout(1) is missing (macOS)", () => {
    // Arrange: a PATH that has perl and sleep but no timeout / gtimeout
    const bin = mkdtempSync(join(tmpdir(), "no-timeout-"));
    dirs.push(bin);
    for (const tool of ["perl", "sleep"])
      symlinkSync(which(tool), join(bin, tool));

    // Act + Assert: 142 = ended by SIGALRM (the shell may exec perl directly)
    const r = run({ PATH: bin });
    expect(r.status === 142 || r.signal === "SIGALRM").toBe(true);
  });
});

describe("neighborTests", () => {
  const dirs = [];
  afterEach(() => {
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });
  const tree = (...files) => {
    const root = mkdtempSync(join(tmpdir(), "neighbors-"));
    dirs.push(root);
    for (const f of files) {
      mkdirSync(join(root, f, ".."), { recursive: true });
      writeFileSync(join(root, f), "");
    }
    return root;
  };

  test("picks the tests in the changed folders only, not deeper ones", () => {
    const root = tree(
      "src/a/x.test.tsx",
      "src/a/deep/y.test.ts",
      "src/b/z.test.ts",
    );
    expect(neighborTests(["src/a/x.tsx", "doc/p.mdx"], root)).toEqual([
      "src/a/x.test.tsx",
    ]);
  });

  test("gives up when the change reaches outside src/", () => {
    expect(neighborTests(["src/a/x.ts", "scripts/y.mjs"], tree())).toBe(null);
  });
});
