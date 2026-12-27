# ADR-0153: AI assistants work with the signed-in user's rights

- **Status**: Accepted
- **Date**: 2026-12-26
- **Issue**: #153

## Context

AI assistants and other connected apps read and change CRM data through the MCP server, which runs SQL the model writes.

## Decision

The server runs each statement as the signed-in user, under row level security, through a database role that can only act as that user. It accepts only allowed statements and functions. A connected app's token works through this server only, not the REST API or storage.

## Consequences

- An assistant can do no more than the person who approved it.
- A new SQL function must be added to the allow list before an assistant can call it.
- Results, time and calls per user are limited.

## Alternatives considered

- Checking statements with a third-party SQL parser: used first, then replaced by checks on Postgres-like tokens and the database catalog.
- Turning dynamic client registration off: kept on, because AI assistants register themselves to connect.
