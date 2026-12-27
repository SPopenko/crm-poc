// Publishes dist/ (the app, with the documentation in dist/doc/) as the whole
// content of the GitHub Pages branch, keeping its history.
//
//   make build doc-build-dist && npm run ghpages:deploy
//
// DEPLOY_BRANCH (gh-pages) and DEPLOY_REPO_URL (the origin remote) are optional.
import { existsSync } from "node:fs";
import path from "node:path";
import * as ghpages from "gh-pages";

const fail = (message) => {
  console.error(message);
  process.exitCode = 1;
};

// gh-pages keeps the dot-files of the branch: remove what dist/ does not hold
const removeStaleFiles = async (git) => {
  const { output } = await git.exec("ls-files", "-z");
  const stale = output
    .split("\0")
    .filter(
      (file) =>
        file && file !== ".nojekyll" && !existsSync(path.join("dist", file)),
    );
  if (stale.length) await git.rm(stale);
};

const publish = () =>
  ghpages.publish(
    "dist",
    {
      branch: process.env.DEPLOY_BRANCH || "gh-pages",
      repo: process.env.DEPLOY_REPO_URL || undefined,
      dotfiles: true,
      // Pages would otherwise hide files whose names start with "_"
      nojekyll: true,
      beforeAdd: removeStaleFiles,
    },
    (error) => {
      if (!error) return;
      // Git messages may quote a remote URL that carries a token
      // or a cache folder named after it
      const message = String(error.message)
        .replace(/\/\/[^@\s/]+@/g, "//")
        .replace(/![^!@\s/]+@/g, "!");
      fail(`Failed to deploy to GitHub Pages: ${message}`);
    },
  );

if (existsSync("dist/doc/index.html")) {
  await publish();
} else {
  fail(
    "Not publishing: dist/doc/index.html is missing, so the documentation would be removed. Run `make build doc-build-dist` first.",
  );
}
