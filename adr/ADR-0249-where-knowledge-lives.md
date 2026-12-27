# ADR-0249: Decisions in adr/, current behavior in doc/

- **Status**: Accepted
- **Date**: 2026-12-27
- **Issue**: #249

## Context

Project knowledge was spread over `docs/`, the documentation site in `doc/`, `MEMORY.md` and an unused pattern ledger. Parts of `docs/` contradicted the code, and no agent had to keep any of it up to date.

## Decision

`adr/` records why something was decided, and `doc/` describes how it works now. Agent instructions stay in `AGENTS.md` and `.claude/`, short extra facts in `MEMORY.md`. Records are named after their GitHub issue.

## Consequences

- A change that makes a page wrong also corrects it, and the reviewer agent checks this.
- `docs/` goes away (#261), and the pattern ledger is removed.
- The documentator agent writes only `MEMORY.md`; new rules and skills are added in a normal session.

## Alternatives considered

- Everything in ADRs: pages about current behavior change often, while a record should not.
- Session and task numbers in file names: unique, but they say nothing to a reader later.
