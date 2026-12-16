# E07 — Offers, placements and fees

**Wave 2 · Hard depends on: E00, E06 · Soft: E05, E10 (dashboard placements), E03 (client placements tab)**

## Goal

Record offers, then place the candidate with the fee computed from the client's
terms and the guarantee end date from the guarantee period; close the job when
the last opening is filled.

## How it should work

Flows: [flows.md §4–6](../design/flows.md#4-offer).

- **Offer dialog** (kind `offer` in the registry, also "New offer" in the panel):
  salary prefill (latest offer → expected salary → job max), start date, status,
  notes. Several offers per application; latest shown on card and panel.
  Accepted → offers to move to Placed; declined → offers to reject ("Withdrew").
- **Placement dialog** (kind `placed`, required): salary, start date, fee %
  (job → client → settings), live fee amount, guarantee end (start + client or
  settings days), credited recruiter. Retained clients show the retainer note.
  Confirm calls `placeApplication`.
- **Job filled dialog** after placement when placed ≥ openings: Mark filled and
  reject others / Mark filled only / Not now (`closeJobAsFilled`).
- Panel sections `ApplicationOfferSection`, `ApplicationPlacementSection`;
  placement invoice status editable (not invoiced / invoiced / paid).
- `placements` list page (`#/placements`, reachable from dashboard "View all"):
  candidate, job, client, start, fee, guarantee end, invoice status, filters by
  period and recruiter.

## Acceptance criteria

- [ ] Fee precedence: job fee 25% beats client 18% beats settings 20%; amount = round(salary × % / 100); editing % recomputes, editing amount overrides.
- [ ] Guarantee end = start date + client guarantee days, else settings days.
- [ ] Cancelling the placement dialog leaves the card in its previous stage.
- [ ] Filling the last opening offers the job-filled dialog; "reject others" moves every other active application to Rejected with "Position filled" and the job becomes Filled.
- [ ] Candidate status becomes Placed; placement shows on dashboard, client Placements tab and placements page.
- [ ] Unit tests for fee and guarantee computations (edge cases: no client fee, retained, override); e2e: offer → accept → place → job filled.
