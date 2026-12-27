# ADR-0139: Private attachments with expiring links

- **Status**: Accepted
- **Date**: 2026-12-24
- **Issue**: #139

## Context

Attached files must be available to signed-in users only. The app already stored permanent file links in its records.

## Decision

The attachments bucket is private. Records keep the same stored URL; the data provider swaps it for a one-hour signed URL when data is read, and removes the signature before anything is saved.

## Consequences

- Existing records need no rewrite.
- A link copied out of the app stops working after an hour.
- Every new place that shows or saves a file must go through the data provider.

## Alternatives considered

- Keeping the bucket public: anyone with a link could open the file without signing in.
- Rewriting the links stored in existing records: avoided by keeping the stored URL stable.
