# ADR-0207: Candidate list search runs in a database function

- **Status**: Accepted
- **Date**: 2026-12-27
- **Issue**: #207

## Context

The list resolved a search into at most 200 ids per resource, then filtered them. Later matches were silently lost.

## Decision

`search_candidates(query)` returns `setof candidates_summary` (security invoker), so filters, sorting, paging, counting and export apply to every match.

## Consequences

- Note excerpts still come from `global_search` and cover only its newest matching notes.
- The function depends on the view: a migration that drops the view or a column must drop and recreate it.
- The demo provider emulates the search on its own.

## Alternatives considered

- A search column on the view: it would aggregate every note for every row.
- Keep the id list and warn that results are partial: the export would stay incomplete.
