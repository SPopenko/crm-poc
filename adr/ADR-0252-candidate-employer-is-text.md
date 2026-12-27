# ADR-0252: A candidate's employer is text, with no link to a Unit

- **Status**: Accepted
- **Date**: 2026-12-27
- **Issue**: #252

## Context

A Unit is an organisation that opens vacancies. Candidates also pointed to a Unit through `unit_id`, and imports and inbound email created a Unit for every employer name, so employers filled the list of Units.

## Decision

A candidate has no direct link to a Unit. The employer is the text in `candidates.current_company`. A candidate relates to a Unit only through applications to its vacancies.

## Consequences

- Candidate imports and inbound email never create Units.
- The migration copies the name of a linked Unit into an empty `current_company`.
- A Unit's activity lists its own creation only; `activity_log.unit_id` is filled for units alone.
- Employers cannot be opened or counted as records; they are found by text.

## Alternatives considered

- Keep `unit_id` beside `current_company`: two places for one fact, and the Unit list keeps filling with employers.
- A separate table of employers: nothing needs to manage employers as records.
