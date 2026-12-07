/* eslint-disable no-console */
// Publish screenshots to the image-only `pr-assets` branch and print Markdown.
//
//   node scripts/publish-screenshots.mjs <issue-number> <image> [<image> ...]
//
// Images land in `issue-<N>/` on the orphan branch `pr-assets` (created on the
// first run, never merged into main). The printed Markdown uses raw GitHub URLs
// so the pictures render inline in issue comments and PR descriptions.
// Needs push access to `origin`; works on a public repository.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

const BRANCH = "pr-assets";
const [issue, ...images] = process.argv.slice(2);

if (!/^\d+$/.test(issue ?? "") || images.length === 0) {
  console.error(
    "Usage: node scripts/publish-screenshots.mjs <issue-number> <image> [<image> ...]",
  );
  process.exit(1);
}

const git = (cwd, ...args) =>
  execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  }).trim();

const repoRoot = git(process.cwd(), "rev-parse", "--show-toplevel");
const remoteUrl = git(repoRoot, "remote", "get-url", "origin");
const slug = remoteUrl.match(
  /github\.com[:/]([^/]+\/[^/.]+?)(?:\.git)?\/?$/,
)?.[1];
if (!slug) {
  console.error(`Cannot derive owner/repo from origin: ${remoteUrl}`);
  process.exit(1);
}

const work = mkdtempSync(join(tmpdir(), "pr-assets-"));
try {
  const exists = git(repoRoot, "ls-remote", "--heads", "origin", BRANCH) !== "";
  if (exists) {
    git(repoRoot, "fetch", "origin", `${BRANCH}:refs/remotes/origin/${BRANCH}`);
    git(repoRoot, "worktree", "add", "--detach", work, `origin/${BRANCH}`);
  } else {
    git(repoRoot, "worktree", "add", "--detach", work);
    git(work, "checkout", "--orphan", BRANCH);
    git(work, "rm", "-rf", "--quiet", ".");
  }

  const dir = join(work, `issue-${issue}`);
  mkdirSync(dir, { recursive: true });
  for (const image of images) copyFileSync(image, join(dir, basename(image)));

  git(work, "add", "-A");
  if (git(work, "status", "--porcelain") !== "") {
    git(
      work,
      "-c",
      "user.name=claude-assets",
      "-c",
      "user.email=noreply@anthropic.com",
      "commit",
      "-m",
      `Add screenshots for issue #${issue}`,
    );
    git(work, "push", "origin", `HEAD:refs/heads/${BRANCH}`);
  }

  const sha = git(work, "rev-parse", "HEAD");
  // Pin to the commit so the URLs never change when the branch moves on.
  for (const image of images) {
    const name = basename(image);
    const url = `https://raw.githubusercontent.com/${slug}/${sha}/issue-${issue}/${encodeURIComponent(name)}`;
    console.log(`![${name}](${url})`);
  }
} finally {
  git(repoRoot, "worktree", "remove", "--force", work);
  rmSync(work, { recursive: true, force: true });
}
