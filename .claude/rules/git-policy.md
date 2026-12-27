---
paths:
  - "**/*"
---

# Git policy for agents

This policy applies to the **harness agents** (orchestrator, planner, developer,
test-writer, quality-reviewer, merger, documentator). The user owns the REMOTE and
the promotion of shared history: harness agents never push, pull, or force-push.
What an agent MAY do LOCALLY depends on its role and is scoped to its own worktree /
branch.

## Developer and test-writer - commit your OWN task branch (required)

Building your task branch IS the mechanism the reviewer reads and the merger merges,
so you MUST commit. Allowed, scoped to `<WORKTREE_PATH>` on `BRANCH_NAME`:

- `git add`, `git commit` - atomic commits, subject `feat(TASK-XXX):` / `fix(TASK-XXX):`
- `git rebase session/<SESSION_SHORT_ID>` - rebase your OWN branch onto the session
  branch (NEVER onto the base branch: that pulls other sessions' work into yours)
- `git status` / `git diff` / `git log` / `git branch` / `git stash`

Not allowed: committing on the base branch / `session/<id>` / `main`; `git push` /
`git pull`; force-push; `git reset --hard` onto a shared ref.

## Merger - the agent that mutates shared branches

Shared branches are its job; the only other writers are the two narrow cases below
(conflict resolver, documentator).

Merging task branches into `session/<id>`, promoting `session/<id>` into the base
branch under `.promote.lock`, and the promotion-lock command set in MIGRATION / PROMOTE
mode (including the destructive git ops the lock needs) ARE its job. See `merger.md`.

## Conflict resolver - one merge commit

A developer dispatched as `promotion-conflict-resolver` may, only under `.promote.lock`,
resolve a `session->base` merge conflict in the project folder and commit that merge on
the base branch (see `orchestrator.md`). Nothing else, and never a push.

## quality-reviewer / planner / orchestrator - read-only git

`git diff` / `status` / `log` / `branch --show-current` / `git fetch` (read) /
`git stash`. No `commit` / `rebase` / `merge` / `push` / `pull` / `reset` / branch
`checkout`. The orchestrator also prunes stale worktree refs (`git worktree prune`).

## Documentator - one commit

`git log` / `show` / `diff`, plus one `git add` and `git commit` of `MEMORY.md` in
the project folder (see `documentator.md`). Nothing else.

## Never (any harness agent)

`git push`, `git pull`, force-push, or any write to the remote. The user owns the
remote and the base branch.

## Outside this policy

These pushes are not made by a harness agent:

- A top-level session (the main thread, including a cloud session) working on an
  issue or a user request may push its own branch and open a pull request
  (`visual-proof.md`). The `pre-pr-checks` hook checks its `git push` and
  `gh pr create`.
- That session may run `scripts/publish-screenshots.mjs`, which pushes images to
  the `pr-assets` branch.
