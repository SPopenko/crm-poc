# ADR-0159: Append-only audit log and admin-run retention

- **Status**: Accepted
- **Date**: 2026-12-26
- **Issue**: #159, #173

## Context

The CRM holds resumes and identity details. It needs a history of changes, and a way to erase personal values once they are no longer needed.

## Decision

The audit log is append-only and logs identity values and free text without the value. Nothing is erased automatically: an administrator runs the purge, which only blanks personal values and never removes a row.

## Consequences

- Who did what and when stays complete, also after a purge.
- Personal values stay until an administrator runs the purge.
- A deleted letter is kept whole in the log, because it is an issued document, until the purge.
- The log has no foreign key to `staff`, so deleting a staff row cannot change it.

## Alternatives considered

- Erasing automatically after the retention period: excluded by the acceptance criteria of #173.
