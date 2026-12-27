---
name: adr-writing
description: Architecture Decision Record format and rules, for any session or agent. Load when the implementation introduces a structural decision worth remembering 6 months later — new pattern, new dependency, deliberate departure from convention, non-obvious schema choice. Skip for naming and file-layout micro-choices. No ADR is the default.
---

# ADR — Architecture Decision Record

Load only when you have a structural decision to record. Default behaviour is **no ADR**.

An ADR says why something was decided. How it works now belongs on a page in `doc/` (see "Where Decisions and Documentation Live" in `AGENTS.md`).

## When to write one

Yes:
- New pattern introduced into the codebase (not just used once — recurring).
- New runtime dependency (npm package, new Supabase extension, external service).
- Deliberate departure from an existing convention.
- Non-obvious schema choice (denormalisation, computed column, soft-delete strategy).

No:
- File naming, folder placement.
- A bug fix or refactor with no structural impact.
- Style decisions already captured by lint/prettier.

## File naming

Path: `adr/ADR-<NNNN>-<slug>.md`, from the repository root. In a harness ticket that is `<WORKTREE_PATH>/adr/`, and the merger ships it.

- `<NNNN>` is the GitHub issue the decision belongs to, padded to four digits: `adr/ADR-0079-public-read-only-api.md`. A harness ticket carries it as `issue_number`. Never guess one, and never take the next free number.
- `<slug>` is kebab-case, ASCII, ≤ 40 chars, and names the decision.
- Several records may share an issue; the slugs keep them apart.
- **No issue?** Use `ADR-<SESSION_SHORT_ID>-<TASK-XXX>-<slug>.md` in a harness ticket (the session id is the prefix of your `BRANCH_NAME`), or `ADR-<YYYYMMDD>-<slug>.md` elsewhere.

**Why not a running number**: parallel developers branch from the same base and would all pick the same next one. Different slugs hide that from `git merge`, so duplicates land silently. An issue number means the same thing to everyone.

## Changing a decision

An accepted record is history: do not rewrite it. Write a new one, and change only the status line of the old one to `Superseded by ADR-<NNNN>-<slug>`. Then correct the page in `doc/` that describes the behavior.

## Source-code reference

One comment at the most representative line of the change, pointing at the ADR you just wrote:

- TS/JS/CSS: `// See adr/ADR-<NNNN>-<slug>.md`
- Python/SQL/shell: `# See adr/ADR-<NNNN>-<slug>.md` (SQL: `--`)

No need for more than one; reviewers follow the link. A decision without code needs none.

## Commit

The ADR and its reference comment go in the same commit as the code they describe. In a harness ticket the subject is:

```
docs(TASK-XXX): ADR-<NNNN> <title>
```

## Template (≤ 25 lines)

```markdown
# ADR-<NNNN>: <decision title>

- **Status**: Accepted
- **Date**: YYYY-MM-DD
- **Issue**: #<number> (or the harness session and ticket)

## Context

2–4 lines on what made this decision necessary.

## Decision

1–3 lines on what was chosen.

## Consequences

- Up to 4 bullets: what this enables, costs, locks in.

## Alternatives considered

- Up to 3, one line each, with reason for rejection. If none were captured, write `- _Not captured at decision time._` — never invent.
```

Keep it short. An ADR longer than 25 lines is a sign that the decision either belongs in code comments or is actually several decisions that should be split. The one exception is the record of the product decisions D1 to D24, which keeps them as one list because the code cites those numbers.

## Red Flags

- An ADR written for a naming, file-placement, or pure-style choice (no ADR is the default).
- A running or guessed number in the filename instead of the issue number.
- An accepted record rewritten instead of superseded.
- A description of how something works now: that is a page in `doc/`.
- An ADR committed separately from the code it describes, or written outside the worktree of a harness ticket.
- `Alternatives considered` invented after the fact instead of `- _Not captured at decision time._`.
- An ADR past 25 lines likely belongs in code comments or is several decisions.

## Verification

- [ ] The change is a genuine structural decision (new pattern, dependency, convention departure, non-obvious schema) otherwise no ADR.
- [ ] The filename follows "File naming", and the number is a real issue.
- [ ] The body has a status and follows the template in ≤ 25 lines.
- [ ] If there is code, exactly one source-code comment points at the ADR, in the same commit.
- [ ] A record it replaces says so in its status line.
