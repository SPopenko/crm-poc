# ADR-0302: A recommendation is also a submission

- **Status**: Accepted
- **Date**: 2026-12-29
- **Issue**: #302

## Context

D20 started a submission at the interview stage only. Stage moves are free (D23), so a candidate recommended without an interview was missing from Submissions.

## Decision

A submission starts on the first entry into a stage of kind `interview` or `recommended`. This replaces D20 of ADR-0036.

## Consequences

- Every recommended candidate is listed, dated by the earlier of the two entries.
- A decline before either stage is not a submission; a decline afterwards stays listed.
- Only an insert or a stage change sets the date, so a reorder no longer does.

## Alternatives considered

- Keep the interview-only rule: recommended candidates stay missing from the list.
