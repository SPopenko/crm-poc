# ADR-0251: Harness changes accepted on a hook replay, not a live run

- **Status**: Accepted
- **Date**: 2026-12-27
- **Issue**: #251 (also closes #263)

## Context

Both issues ask for an end-to-end harness run. Cloud sessions do not run the repository hooks, and no local session was available.

## Decision

Accept a replay as the end-to-end check: hooks called by hand with constructed payloads in a scratch clone, and the agents' git steps done by hand (simple, complex, recovery, migration up to the database).

## Consequences

- Not verified: a run by real agents in a live local session, and the drift check, type generation and migration apply (no Docker).
- Known gaps: a session forks only once; a resolved promotion conflict is not validated; an abandoned blocked simple commit is carried by the next merge.
- More known gaps: a new ticket can pick up a failed ticket's branch; after `NO_MIGRATION_NEEDED` the session still counts as having a migration pending.

## Alternatives considered

- Keep the issues open until a local run: the owner does not want partly done issues left open.
