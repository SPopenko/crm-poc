# Configurable pipelines per job type

Requirement: "Pipeline should be configurable per job type in UI."

## Concepts

- A **pipeline** is a named, ordered list of **stages**.
- Each stage has a free **name** and a fixed **kind**. Kinds are the only thing
  the code knows about:

| Kind | On entering the stage | Board |
|---|---|---|
| `active` | nothing | normal column |
| `submitted` | stamps `submitted_at`/`submitted_by` the first time; the application appears in Submissions | normal column, send icon on card |
| `interview` | offers "Schedule interview" (skippable) | card shows next interview date |
| `offer` | opens the Offer dialog (salary, start date) — skippable | card shows offered salary |
| `placed` | opens the Placement dialog (fee, guarantee) — required to complete the move | green column |
| `rejected` | asks for a rejection reason — required | collapsed column, always last |

- A **job type** (e.g. "Tech – permanent", "Executive search") names the pipeline
  new jobs of that type use.
- A **job** stores its own `pipeline_id`, copied from the job type at creation.
  Changing the job type's pipeline later does not move existing jobs.

## Rules

1. Every pipeline has exactly one `placed` stage and exactly one `rejected` stage.
2. At least one `active` stage; the first stage by position is the entry stage
   for new applications and must be `active`.
3. Several stages may share a kind (e.g. "First interview" and "Final interview",
   both `interview`).
4. Stage order is free except that `rejected` is always displayed last.
5. A pipeline used by no job and no job type can be deleted; otherwise it can
   only be archived (hidden from pickers, existing jobs keep working).

## Editing a pipeline that is in use

| Change | Effect |
|---|---|
| Rename, recolour, change SLA | Immediate on every job using the pipeline |
| Reorder | Immediate; cards keep their stage |
| Add a stage | Immediate; empty column appears on every job board |
| Change kind | Allowed except it may not break rules 1–2; affects future moves only (no retroactive submissions) |
| Delete a stage with no applications | Immediate |
| Delete a stage with applications | Dialog: "N applications are in *Tech test*. Move them to:" [stage picker]. Moves them (with a history row each) then deletes |

## Changing a job's pipeline

Job edit form → "Pipeline" select (defaults to the job type's). If the job has
applications, saving opens a **stage mapping** dialog: each current stage with
cards → a stage of the new pipeline, prefilled by matching kind then position.
Confirm moves every application (history rows record the move) and switches the
job. Changing the job type alone only offers to switch the pipeline.

## Seeded pipelines and job types

| Pipeline | Stages (kind) |
|---|---|
| **Agency – tech** (default) | Sourced (active) · Screening (active) · Tech test (active, SLA 7) · Submitted to client (submitted) · Client interview (interview) · Offer (offer) · Placed (placed) · Rejected (rejected) |
| **Executive search** | Research (active) · Longlist (active) · Shortlist (submitted) · First interview (interview) · Final interview (interview) · References (active) · Offer (offer) · Placed (placed) · Rejected (rejected) |
| **In-house hiring** | Applied (active) · Phone screen (active, SLA 3) · Onsite (interview) · Offer (offer) · Hired (placed) · Rejected (rejected) |

| Job type | Pipeline | Default employment type |
|---|---|---|
| Tech – permanent | Agency – tech | permanent |
| Contract / interim | Agency – tech | contract |
| Executive search | Executive search | permanent |
| In-house role | In-house hiring | permanent |

## Settings UI (summary — full layout in screens.md)

Settings › **Pipelines** tab: left, the list of pipelines (name, # stages, # jobs,
default badge, "New pipeline", "Duplicate"); right, the selected pipeline's stage
editor — drag handle, name, kind select, colour, SLA days, delete — with a live
preview strip of the board's columns and validation messages for rules 1–2.

Settings › **Job types** tab: a table of job types — name, pipeline select,
default employment type, number of jobs, archive.

## Where kinds are consumed (contract for the feature tracks)

`src/components/atomic-crm/pipelines/stageKinds.ts` (created in E00) exports the
kind list, labels and icons, and `onEnterStage(kind)` returning which dialog to
open. E05 (board), E06 (application panel), E07 (offers/placements) all call it,
so a new kind behaviour is added in one place.
