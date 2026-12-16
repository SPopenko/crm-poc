# E10 — A dashboard for recruiters

**Wave 1 · Hard depends on: E00 · Soft: E07 (placements data is seeded by E00, so the widget works before E07)**

## Goal

Start the day with open jobs and their candidates per stage, upcoming
interviews, tasks, and placements of the last 90 days with their fees; switch
between my work and the team's in one click.

## How it should work

Layout: [screens.md § Dashboard](../design/screens.md#dashboard-e10).

- **Mine / Everyone** toggle persisted in the store; scopes every widget.
- Open jobs (from `jobs_summary`): stage chips in pipeline order, active count,
  days open; click → job board.
- Recent placements (last 90 days, `placements_summary`): fee per row and total.
- Pipeline health KPIs: active applications, submissions this week, interviews
  this week, offers out, cards over SLA (click → filtered list).
- Upcoming interviews grouped Today / Tomorrow / Later; click → application panel.
- Tasks & reminders (existing widget with application reference).
- Latest activity (existing log extended with stage moves, placements, typed notes).
- Empty-state stepper for a new account; mobile dashboard shows interviews and tasks first.

## Acceptance criteria

- [ ] Toggling Mine/Everyone changes every widget's numbers consistently with the data.
- [ ] Placement total equals the sum of fees in the last 90 days for the scope.
- [ ] Interviews grouping uses the user's local day boundaries.
- [ ] Clicking an interview opens the right job with the panel.
- [ ] Tests per widget with FakeRest data (scope filtering, totals, grouping).
