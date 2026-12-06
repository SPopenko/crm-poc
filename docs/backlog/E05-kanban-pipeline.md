# E05 — A Kanban pipeline for every job

**Wave 1 · Hard depends on: E00 · Soft: E04 (job page), E06 (panel opens on card click), E02 (pipelines edited)**

## Goal

Drag each candidate from stage to stage on the job's board and see at a glance
how long they've been there and what's next.

## How it should work

- `jobs/pipeline/JobPipelineBoard.tsx` renders one column per stage of the
  job's pipeline (position order, rejected last and collapsed by default) from
  `applications_summary`.
- Column header: name, count, kind icon, SLA hint.
- Card: avatar, name, current title, location, time in stage (amber over SLA),
  next interview chip, offer salary chip in offer stage, submitted icon;
  rejected cards show the reason.
- Drag and drop between and within columns (reuse the deals board's
  `@hello-pangea/dnd` approach). Dropping calls `useStageMove()` (E00), which
  opens the dialog for the target kind; cancelling reverts the card.
- Card click sets `?application=<id>` (opens E06's panel).
- Toolbar: filter cards by name/skill, show/hide rejected, Add candidates.
- Board updates optimistically and refetches on success.

## Acceptance criteria

- [ ] Board columns match the job's pipeline, including after a pipeline edit in Settings.
- [ ] Drag to an active stage moves immediately and writes history; drag to Rejected asks for a reason and cancel restores the card's position.
- [ ] Reordering within a column persists `index`.
- [ ] Time in stage and SLA highlighting are correct.
- [ ] Rejected column collapses/expands and shows its count.
- [ ] Works on mobile as a horizontally scrollable board (stage select instead of drag is acceptable).
- [ ] Tests for column building/ordering and card badges; e2e: drag a card to the next stage.
