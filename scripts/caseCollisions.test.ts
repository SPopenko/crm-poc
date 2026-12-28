import { execFileSync } from "node:child_process";
import { describe, expect, test } from "vitest";

describe("source file names", () => {
  // On a case-insensitive disk (macOS, Windows) `Foo.tsx` and `foo.ts` are one
  // module to the compiler, while Linux CI builds them without complaint.
  test("never differ only by letter case", () => {
    const seen = new Map<string, string>();
    const collisions: string[] = [];
    const files = execFileSync("git", [
      "ls-files",
      "src",
      "supabase",
      "scripts",
    ])
      .toString()
      .split("\n")
      // test files are never imported, so their names cannot clash
      .filter((file) => /(?<!\.test)\.(ts|tsx|js|mjs)$/.test(file));
    for (const file of files) {
      const key = file.replace(/\.\w+$/, "").toLowerCase();
      const other = seen.get(key);
      if (other) collisions.push(`${other} / ${file}`);
      seen.set(key, file);
    }
    expect(collisions).toEqual([]);
  });
});
