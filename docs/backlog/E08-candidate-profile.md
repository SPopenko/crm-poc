# E08 — Candidate profiles with quick actions

**Wave 1 · Hard depends on: E00 · Soft: E06 (application panel link), E09 (shared contacts folder: E09 owns list files)**

## Goal

One page with current title and company, location, expected salary,
availability, skills, resume and consent, every job the candidate is in with its
stage, and one-click call/WhatsApp/email/LinkedIn with logging.

## How it should work

Layout: [screens.md § Candidate profile](../design/screens.md#candidate-profile-e08).

- Header chips: expected salary, availability ("Available now" when
  `available_from` ≤ today or null shown as "Availability unknown"), skills, status.
- Quick actions: Call (`tel:`), WhatsApp (`https://wa.me/<digits>`), Email
  (`mailto:`), LinkedIn; each opens the link and opens the note composer
  prefilled with that note type. Disabled with tooltip when the data is missing.
- **Applications** section: one row per application with inline stage select
  (`useStageMove()`), time in stage, next interview, "Open" → job board with
  panel; "Add to job" → job picker (open jobs) → `addCandidatesToJob`.
- **Activity**: note composer with type chips, related job select, candidate
  status change, attachments; feed shows "Call logged by X".
- Aside: contact details, resume (upload, open, view pasted text), consent
  block, background, recruiter, tags, vCard, merge.
- Candidate form (create/edit) with the new fields and sections.
- Hiring managers (client_contact) use the same show page in a reduced form:
  no applications/consent/resume, shows the client and jobs they manage.

## Acceptance criteria

- [ ] All profile fields display and edit; resume upload stores the file and it opens.
- [ ] Clicking WhatsApp opens `wa.me` with the phone's digits and the composer with type WhatsApp.
- [ ] Changing a stage from the profile follows the same dialogs as the board.
- [ ] Add to job from the profile creates the application in the entry stage.
- [ ] Notes show their type icon and related job.
- [ ] Tests for availability label, wa.me link building, sections; e2e: log a call from the profile.
