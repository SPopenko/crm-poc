# Business flows

All mutations below go through the recruiting dataProvider methods created in
E00 (`moveApplication`, `addCandidatesToJob`, `placeApplication`,
`closeJobAsFilled`, `replacePipelineStage`, `switchJobPipeline`). Each is
implemented for both Supabase and FakeRest so the demo behaves like production.

## 1. Application lifecycle

```mermaid
stateDiagram-v2
    [*] --> Entry: Add candidate to job
    Entry --> Active: drag / stage select
    Active --> Submitted: enter submitted-kind stage (stamps submission once)
    Submitted --> Interview: enter interview-kind stage (offer to schedule)
    Interview --> Interview: next interview stage
    Interview --> Offer: enter offer-kind stage (offer dialog)
    Offer --> Placed: enter placed stage (placement dialog, required)
    Active --> Rejected: reason required
    Submitted --> Rejected
    Interview --> Rejected
    Offer --> Rejected
    Rejected --> Active: reopen (clears reason)
    Placed --> [*]
```

Any stage can move to any other (recruiters skip stages); the dialogs depend only
on the **kind of the target stage**. Moving backwards is allowed and logged.

## 2. Moving a card (`moveApplication`)

Trigger: drag on the board, the stage select in the application panel, or the
stage select on the candidate profile.

1. Look up the target stage kind → `onEnterStage(kind)`:
   - `rejected`: modal "Reject *Name* for *Job*" with reason select (required)
     and optional note. Cancel reverts the drag.
   - `placed`: Placement dialog (§5). Cancel reverts the drag.
   - `offer`: Offer dialog (§4); "Skip" moves without an offer.
   - `interview`: Schedule interview dialog (§3); "Skip" moves without one.
   - `submitted`, `active`: no dialog.
2. Write in one call: `applications.stage_id`, `stage_entered_at = now()`,
   `index`; insert `application_stage_changes` (from, to, to_stage_name,
   sales_id); if kind is `submitted` and `submitted_at` is null set
   `submitted_at`/`submitted_by`; if `rejected` set `rejection_reason`/`rejected_at`;
   leaving `rejected` clears both.
3. Optional activity note is created as a `contact_notes` row with
   `application_id`.
4. The board updates optimistically (as the deals board does today).

## 3. Interviews

- Created from: entering an `interview` stage, "Schedule interview" in the
  application panel, or the candidate profile's application row menu.
- Fields: date/time, duration, format, location/link, interviewers, notes.
  The interview's `stage_id` is the application's current stage.
- After the time passes the interview shows "Log outcome": status (completed /
  no-show / cancelled), outcome (advance / hold / reject), rating 1–5, feedback.
  Outcome "advance" offers to move to the next stage; "reject" opens the
  rejection modal.
- Shown on: application panel (list), board card ("Interview Dec 12"),
  dashboard "Upcoming interviews", candidate profile.
- Scheduling creates a task linked to the interview (`tasks.interview_id`). The
  task follows it: a new time is its new due date, a cancelled interview closes
  it. An interview scheduled before the link existed has its task matched by
  application and time.
- Declining an application or closing a vacancy cancels its future scheduled
  interviews. Past, completed and no-show interviews stay as they are.
- These rules are database triggers (mirrored in FakeRest), so they apply to
  every write path and to tasks of any staff member.

## 4. Offer

- Dialog: salary (prefilled with the latest offer, else the candidate's expected
  salary, else job `salary_max`), start date, status (default `extended`), notes.
- Several offers per application (counter-offers); the latest is shown on the
  card and panel. Status changes: accepted → offers to move to the `placed`
  stage (opens §5 prefilled); declined → offers to reject with reason "Withdrew".

## 5. Placement and fee (`placeApplication`)

Placement dialog, required to enter the `placed` stage:

| Field | Prefill | Editable |
|---|---|---|
| Salary | accepted/latest offer salary → expected salary | yes |
| Start date | offer start date | yes (required) |
| Fee % | `job.fee_percent ?? client.fee_percent ?? settings.defaultFeePercent` | yes |
| Fee amount | `round(salary × fee% / 100)`, recomputed live | yes (override) |
| Guarantee end | `start_date + (client.guarantee_days ?? settings.guaranteeDays)` | yes |
| Credited recruiter | job recruiter | yes |

Retained clients show "Retained — retainer of $X already agreed" under the fee as
information only (no installment tracking in the POC).

On confirm: create `placements`, move the application (§2), set candidate
`status = 'Placed'`, mark the accepted offer `accepted`. Then run §6.

## 6. Job filled (`closeJobAsFilled`)

After a placement, if `placed_count >= job.openings` show:

> All 2 openings of *Senior Frontend Engineer* are filled. Mark the job as filled
> and reject the 9 other active candidates with the reason "Position filled"?
> [Mark filled and reject others] [Mark filled only] [Not now]

"Mark filled and reject others" sets `jobs.status = 'filled'`, `closed_at`, and
moves every non-placed, non-rejected application to the `rejected` stage with
reason "Position filled" (history rows written, no per-card modal).

Manually setting a job to `filled` or `cancelled` from the job header offers the
same bulk reject (reason "Position filled" or "Job cancelled").

## 7. Adding candidates to a job (`addCandidatesToJob`)

Entry points: job page "Add candidates" (search picker, multi-select),
candidates list bulk action "Add to job", candidate profile "Add to job".

- Creates one application per candidate in the job pipeline's entry stage,
  history row "created in Sourced".
- Candidates already in the job are skipped and reported ("2 added, 1 already in
  this job").
- Jobs with status other than `open` are not offered in pickers.

## 8. Submissions

- Automatic: the first entry into a `submitted`-kind stage stamps the
  application. No separate record to maintain.
- Shown on: global Submissions page, client page "Submissions" tab, application
  panel ("Submitted by Jane Doe on Nov 22"), board card icon.
- Pipelines without a submitted stage (in-house) simply produce no submissions.

## 9. Duplicates and merge

- On candidate create (form and CSV import): look for existing contacts with the
  same email, same phone (digits only), same LinkedIn URL, or same first + last
  name (case/accent-insensitive). The form shows an inline warning with links:
  "Possible duplicate: Ricky Rice (ricky.rice@example.com) — open / continue anyway".
- Merge: the template's existing "Merge with a duplicate" (`merge_contacts` edge
  function) is extended to move applications (skipping jobs where the survivor
  already has one), interviews follow their application, and placements.

## 10. Notes and quick actions

- Quick actions on the candidate profile: Call (`tel:`), WhatsApp
  (`https://wa.me/<digits>`), Email (`mailto:`), LinkedIn (profile URL). Each
  opens the link **and** opens the note composer prefilled with type = that
  channel, so logging is one click away.
- Note composer: type chips (Note, Call, WhatsApp, Email, Meeting, LinkedIn),
  text, optional related job (application), optional candidate status change,
  attachments. Activity feeds show "Call logged by Olivia for Ricky Rice".

## 11. Dashboard scope switch

Every dashboard widget takes `scope = mine | everyone` from one toggle
(persisted in the ra-core store). Mine = jobs where `sales_id = me`, placements
credited to me, my tasks, interviews on my jobs.
