# E06 — The full story of each application

**Wave 1 · Hard depends on: E00 · Soft: E05 (opened from the board), E08 (opened from the profile) · Blocks: E07**

## Goal

Click a card and see everything about this candidate in this job: stage and time
in it, who submitted them and when, interviews, offers, stage history, notes.

## How it should work

- `applications/ApplicationSheet.tsx`: right sheet driven by `?application=id`
  on the job page (layout: [screens.md § Application panel](../design/screens.md#application-panel-e06)).
- Stage select uses `useStageMove()`; submission line; rejected state with
  reason and **Reopen**.
- **Interviews**: list, Schedule interview dialog, Log outcome dialog
  (status, outcome, rating, feedback). Outcome "advance" offers the next stage,
  "reject" opens the reject dialog. Flows: [flows.md §3](../design/flows.md#3-interviews).
- **Reject dialog** and **Schedule interview dialog** replace the E00 placeholders
  in the dialog registry (kinds `rejected`, `interview`).
- Sections for Offer and Placement render E07's components when present
  (slots `ApplicationOfferSection`, `ApplicationPlacementSection` stubbed by E00).
- **Stage history** timeline from `application_stage_changes`.
- **Notes** filtered by `application_id`, composer prefilled with it.
- Remove from pipeline with confirm.

## Acceptance criteria

- [ ] Opening `#/jobs/1/show?application=9` shows the panel over the board; closing removes the param; browser back works.
- [ ] Moving to an interview stage offers to schedule; the interview appears in the panel, on the card and in "Upcoming interviews".
- [ ] Logging an outcome with rating and feedback shows stars and text in the panel.
- [ ] Rejecting requires a reason; Reopen moves back to the previous stage and clears the reason.
- [ ] History lists every move with date and user, in order.
- [ ] Notes added from the panel appear on the candidate profile with "(Re: Job)".
- [ ] Tests for history rendering and dialogs; e2e: schedule an interview from the panel.
