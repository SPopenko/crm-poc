# E04 — Jobs: list, form and job page

**Wave 1 · Hard depends on: E00 · Soft: E05 (board in Pipeline tab), E06 (panel), E02 (stage mapping dialog)**

## Goal

Clients open jobs with location, salary range, openings, hiring manager,
recruiter and job type; the job page is the home of its pipeline.

## How it should work

- **Jobs list** ([screens.md § Jobs list](../design/screens.md#jobs-list-e04)): status
  tabs, filters (client, job type, recruiter, mine), pipeline mini-bar per row
  from `jobs_summary.stage_counts` in stage order.
- **Job form** sheet: sections Job / Position / Commercial. Choosing a client
  filters hiring managers; choosing a job type prefills pipeline and employment
  type; fee % shows the client's fee as placeholder. Inline "New client" and
  "New hiring manager".
- **Job page**: header card (status menu, Edit, Add candidates), facts row
  ("1 of 2 filled"), tabs Pipeline / Details / Activity. Pipeline tab mounts
  `JobPipelineBoard` (E05) and `ApplicationSheet` (E06) from the E00 slots.
- Changing status to Filled/Cancelled offers the bulk reject (`closeJobAsFilled`).
- Changing the pipeline of a job with applications opens E02's stage mapping
  dialog (until E02 merges: a select-and-confirm fallback).
- "Add candidates" dialog: search candidates (name, title, skill), multi-select,
  already-in-job badges, calls `addCandidatesToJob`.

## Acceptance criteria

- [ ] Create a job for a client with job type "Executive search": its pipeline is Executive search and the form prefilled the employment type.
- [ ] Jobs list filters and status tabs work; mini-bar counts match the board.
- [ ] Add 3 candidates (1 already in the job): 2 added to the entry stage, message reports the skip.
- [ ] Setting status Filled offers bulk reject with "Position filled".
- [ ] Days open and "N of M filled" are correct.
- [ ] Tests for form prefill logic and add-candidates; e2e: create job → add candidates → see them in the first column.
