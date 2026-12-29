# ADR-0036: Product decisions D1 to D24

- **Status**: Accepted
- **Date**: 2026-12-17
- **Issue**: #36

## Context

The v1.1 product decisions were agreed before the build, and code comments cite them by number. They are kept here as one list, with the current names of the entities. A "Note" marks where a later change differs; the decision itself is not rewritten.

## Decisions

- **D1**: Units are a flat list that owns vacancies. Every recruiter sees every unit and vacancy.
- **D2**: The public form is in UK, EN, ES, PT; the CRM interface is in UA and EN.
- **D3**: ID format `UA-004127-3` and `FN-000213-K`: separate sequences with a check character. A later citizenship change does not change the ID.
- **D4**: Duplicates are merged from the record only. No live duplicate check on New candidate or the form; imports tag likely duplicates. _Note: editing a document number or phone to a shared one now also tags the record._
- **D5**: Merge keeps one record; notes, applications, tasks and contacts move over; the deleted record's ID stays as a searchable alias.
- **D6**: The audit log is append-only and records old and new values for every edit, merge, assignment and recruiter change. _Note: identity values and free text are logged without the value, and the retention purge blanks expired personal values (ADR-0159-audit-log-and-retention)._
- **D7**: A vacancy is Active, then Filled or Cancelled. No reopening; "Duplicate as new" instead.
- **D8**: A vacancy has one working recruiter. Any recruiter can take an unassigned vacancy; an administrator can reassign it. Only the working recruiter moves its candidates and issues the letter. _Note: an administrator can do both too._
- **D9**: Two roles: Administrator and Recruiter.
- **D10**: One recruitment pipeline for every vacancy, edited by the administrator in Settings. Several pipelines are v2.
- **D11**: The pipeline is a tab of the vacancy page. A cross-vacancy board is v2.
- **D12**: No payments, fees or benefits for recruiters anywhere in the system.
- **D13**: MVP scope is the agreed proposal; integrations, an inbound API, AI and post-hire phases stay out. _Note: inbound email capture and an MCP server for AI assistants are in the system (ADR-0153-assistant-data-access)._
- **D14**: The public API is read-only and sits behind an API key.
- **D15**: Candidates apply only in the CRM-hosted form; other sites redirect to it.
- **D16**: No stage time limits. Cards show a plain days-in-stage counter.
- **D17**: Core CRM features from v1 stay: dashboard, search with bulk add, application panel, timeline, tasks, contact points, submissions, settings lists.
- **D18**: Desktop first. The public form, Candidates and the record work at phone width.
- **D19**: Export stays for candidates, vacancies, units, submissions and users.
- **D20**: A submission starts at the interview stage; Recommended or Declined closes it. _Superseded by ADR-0302-submission-starts-on-recommendation._
- **D21**: Closing as Filled offers to decline the remaining candidates with the reason "Vacancy filled".
- **D22**: Navigation follows the template: Dashboard, Vacancies, Candidates, Units, Submissions; the avatar menu holds Profile, Users, Settings, Import from JSON and Logout.
- **D23**: No stage entry requirements; any stage move is allowed.
- **D24**: Screens follow the recruitment template with our domain words.

## Alternatives considered

- _Not captured at decision time._
