# Visual proof for issue-driven work

Applies to any implementation request that starts from a GitHub issue ("implement issue #N") and changes something a user can see in the UI.

## Workflow

The top-level session does the publishing steps (3 to 5); harness agents never push (`git-policy.md`).

1. Implement and verify the change as usual (tests green).
2. Capture one screenshot per acceptance criterion with Playwright, against the local stack or the deployed app. Use `deviceScaleFactor: 1`, a 1400x900 viewport and descriptive file names (`01-toggle-everyone.png`). Skip criteria that have no visual effect (for example "tests per widget") and mark them as verified by tests.
3. Publish the images: `node scripts/publish-screenshots.mjs <issue-number> <image> ...`. It pushes them to the orphan branch `pr-assets` under `issue-<N>/` (never merged, no code) and prints Markdown with raw GitHub URLs, so they render inline.
4. Post ONE comment on the issue (`gh api repos/{owner}/{repo}/issues/<N>/comments -f body=...`): the acceptance criteria as a checklist, each ticked item followed by its screenshot, and a link to the PR. Name the environment the shots come from (local or prod).
5. Open the PR with a body that starts with `Closes #N` and embeds one or two key screenshots. Never commit screenshots to the PR's own branch.
6. Do not copy the images to the project's shared folder (`/mnt/project-files/`): screenshots live only in the issue and the PR.

The user judges the feature from the issue (goals next to proof), merges the PR and closes the issue, or reopens it if unhappy.

## Rules

- A criterion is ticked only if you saw it work; never tick one from code reading alone.
- Never include credentials, tokens or real personal data in a screenshot; use the seeded demo data.
- Comments follow `english-only.md`.
