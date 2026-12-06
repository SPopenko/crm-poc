# E02 — Pipelines configurable per job type, in the UI

**Wave 1 · Hard depends on: E00 · Soft: E01 (Settings page), E05 (board reflects edits)**

## Goal

Admins define several pipelines and decide which job type uses which, from
Settings. Full rules: [pipelines.md](../design/pipelines.md).

## How it should work

- **Settings › Pipelines**: list of pipelines (name, stage count, jobs using it,
  default badge) with New, Duplicate, Archive/Delete, Set default. Selecting one
  opens the stage editor: drag to reorder, name, kind (active, submitted,
  interview, offer, placed, rejected), colour, SLA days, delete. A live preview
  strip shows the columns as the board will render them (rejected last).
- Validation blocks saving when a pipeline doesn't have exactly one Placed and
  one Rejected stage, or its first stage isn't Active.
- Deleting a stage that holds applications opens "Move N applications to…" and
  calls `replacePipelineStage`.
- A pipeline used by jobs or job types can only be archived.
- **Settings › Job types**: table of job types (name, pipeline select, default
  employment type, jobs count, archive). New job types appear in the job form.
- **Job form integration** (shared with E04): `switchJobPipeline` stage-mapping
  dialog component lives here (`pipelines/StageMappingDialog.tsx`); E04 opens it
  when a job's pipeline changes and the job has applications.

## Acceptance criteria

- [ ] Create a pipeline "Volume hiring" with 5 stages, assign it to a new job type, create a job of that type: its board shows those 5 columns.
- [ ] Rename and reorder a stage: every job on that pipeline reflects it after refresh; cards keep their stage.
- [ ] Delete a stage with cards: cards end up in the chosen stage with a history row.
- [ ] Validation messages for each rule; save disabled while invalid.
- [ ] Stage mapping dialog prefills by kind then position and moves all applications.
- [ ] Tests for validation rules and mapping prefill; e2e for the first criterion.
