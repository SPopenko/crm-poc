import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const script = fileURLToPath(new URL("./ghpages-deploy.mjs", import.meta.url));

let root: string;
let remote: string;
let env: NodeJS.ProcessEnv;

const write = (directory: string, files: Record<string, string>) => {
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(directory, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
};

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, { cwd, env, encoding: "utf8" }).trim();

const published = () =>
  git(remote, "ls-tree", "-r", "--name-only", "gh-pages").split("\n").sort();

const deploy = (repo = remote) =>
  spawnSync(process.execPath, [script], {
    cwd: root,
    env: { ...env, DEPLOY_REPO_URL: repo },
    encoding: "utf8",
    timeout: 60_000,
  });

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "ghpages-"));
  remote = path.join(root, "remote.git");
  env = {
    ...process.env,
    // Nothing of the developer's git settings, and a clone cache of its own
    GIT_CONFIG_GLOBAL: path.join(root, "gitconfig"),
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.com",
    CACHE_DIR: path.join(root, "cache"),
    DEPLOY_BRANCH: "gh-pages",
  };

  const seed = path.join(root, "seed");
  git(root, "init", "--bare", "--quiet", remote);
  git(root, "init", "--quiet", "-b", "gh-pages", seed);
  write(seed, {
    "old.html": "old",
    ".env.old": "old",
    ".old/nested/.hidden": "old",
    "doc/.gitignore": "*\n",
  });
  git(seed, "add", "--force", ".");
  git(seed, "commit", "--quiet", "-m", "Old content");
  git(seed, "push", "--quiet", remote, "gh-pages");
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("ghpages-deploy", () => {
  it("replaces the branch with dist, dot-files and documentation included", () => {
    write(path.join(root, "dist"), {
      "index.html": "app",
      ".well-known/security.txt": "contact",
      "doc/index.html": "documentation",
    });

    const result = deploy();

    expect(result.status, result.stderr).toBe(0);
    expect(published()).toEqual([
      ".nojekyll",
      ".well-known/security.txt",
      "doc/index.html",
      "index.html",
    ]);
    expect(git(remote, "rev-list", "--count", "gh-pages")).toBe("2");
  });

  it("refuses to publish without the documentation", () => {
    write(path.join(root, "dist"), { "index.html": "app" });

    const result = deploy();

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("dist/doc/index.html is missing");
    expect(published()).toContain("old.html");
  });

  it("exits with an error when publishing fails", () => {
    write(path.join(root, "dist"), { "doc/index.html": "documentation" });

    const result = deploy(path.join(root, "missing.git"));

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Failed to deploy to GitHub Pages");
  });
});
