# E03 — Clients, terms and submissions

**Wave 1 · Hard depends on: E00 · Soft: E04 (client page Jobs tab lists jobs; "New job" opens E04's form)**

## Goal

Each client carries its commercial terms, jobs, hiring managers and activity,
and every candidate sent to a client is on record.

## How it should work

- **Clients list**: name, industry, open jobs count, fee % + type, recruiter;
  filters industry, size, recruiter, has open jobs. "New client".
- **Client form**: existing company fields + Commercial terms: fee %
  (prefilled from settings), contingency/retained (+ retainer amount),
  exclusive, guarantee days (placeholder = settings default).
- **Client page**: header + terms card; tabs Jobs, Hiring managers, Submissions,
  Placements, Activity (see [screens.md § Clients](../design/screens.md#clients-e03)).
  Hiring managers are contacts with `contact_type = client_contact`; "Add hiring
  manager" opens a short contact form (name, title, email, phone).
- **Submissions page** (`#/submissions`): global log from the `submissions` view,
  filters (period, client, job, submitted by, mine, current stage kind), current
  stage badge, export CSV, summary line with conversion.
- Submissions are created automatically by E00's `moveApplication`; this epic
  only displays them.

## Acceptance criteria

- [ ] Client form saves terms; list and page show "18% · Contingency · Exclusive".
- [ ] Hiring managers tab lists only that client's client_contacts; adding one makes it selectable as the hiring manager in the job form.
- [ ] Moving a card into a submitted stage makes it appear on the Submissions page and the client's Submissions tab with submitter and date; moving it again does not create a second entry.
- [ ] Period and "Mine" filters work; CSV export contains the visible columns.
- [ ] Placements tab shows fee and guarantee end for the client's placements.
- [ ] Tests for terms display and submissions filters; e2e: submit a candidate, see it on Submissions.
