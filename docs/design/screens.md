# Screens

Visual mock-ups of the main screens are on the design canvas (link in the PR).
This file is the written spec each feature track implements. Layout follows the
existing app: top navigation bar, content max-width ~1280px, shadcn components,
side sheets for quick create/edit.

## Navigation

Top bar: **Dashboard · Jobs · Candidates · Clients · Submissions** · ⌘K search ·
theme · user menu (Profile, Team, Settings, Import). Route map:

| Route | Screen | Epic |
|---|---|---|
| `#/` | Dashboard | E10 |
| `#/jobs` | Jobs list | E04 |
| `#/jobs/create`, `#/jobs/:id` | Job form (sheet) | E04 |
| `#/jobs/:id/show` | Job page: Pipeline tab | E04 shell, E05 board |
| `#/jobs/:id/show?application=:appId` | Application panel over the board | E06 |
| `#/contacts` | Candidates list (search) | E09 |
| `#/contacts/:id/show` | Candidate profile | E08 |
| `#/companies`, `#/companies/:id/show` | Clients list / client page | E03 |
| `#/submissions` | Submissions | E03 |
| `#/settings` | Settings (tabs) | E01, E02 |

## Dashboard (E10)

Two columns (2/3 + 1/3), stacks on mobile. Header row: "Good morning, Jane" and
the **Mine / Everyone** toggle that scopes every widget.

Left column:
1. **Open jobs** — one row per open job (most recent first, max 8, "View all"):
   title + client, stage chips with counts in pipeline order ("4 Sourced · 5
   Screening · 3 Submitted…"), "14 active", "41 days open". Row click → job board.
2. **Recent placements (last 90 days)** — candidate, job · client, fee, date;
   footer "Total fees, N placements: $47,460".
3. **Pipeline health** — small KPI row: active applications, submissions this
   week, interviews this week, offers out, stalled cards (over SLA).
4. **Latest activity** — the existing activity log, now with typed notes, stage
   moves and placements.

Right column:
1. **Upcoming interviews** — grouped Today / Tomorrow / Later: time, candidate,
   job; click → application panel.
2. **Tasks & reminders** — existing tasks widget (overdue, today, later) with
   "(Re: Candidate · Job)".

Empty state (no jobs): stepper "Add a client → Open a job → Add candidates".

## Jobs list (E04)

Filters bar: status tabs (Open, On hold, Filled, Cancelled, All), Client, Job type,
Recruiter, "Mine". Table: Title (+ job type chip), Client, Location · workplace,
Recruiter, Pipeline mini-bar (counts per stage), Active, Created. "New job"
button. Row click → job page.

## Job form (E04)

Sheet with sections:
- **Job**: Title*, Client* (autocomplete; "New client" inline), Hiring manager
  (contacts of that client, "New hiring manager" inline), Job type* (prefills
  pipeline and employment type), Pipeline (select, defaults from job type),
  Status*.
- **Position**: Location, Workplace*, Employment type*, Salary min/max, Openings*,
  Skills (tags), Description (textarea).
- **Commercial**: Fee % (placeholder "Client's fee: 18%"), Recruiter*.

## Job page (E04 shell, E05 board, E06 panel)

Header card: title, client link, status badge (menu to change status), Edit,
**Add candidates**. Facts row: location · workplace, employment type, salary
range, fee %, openings ("1 of 2 filled"), hiring manager, recruiter, job type ·
pipeline name.

Tabs: **Pipeline** (default) · **Details** (description, skills, terms, hiring
manager card) · **Activity** (notes about this job's applications, stage moves).

### Pipeline board (E05)

- One column per stage in position order; header: stage name, count, kind icon
  (send / calendar / gift / trophy), SLA hint.
- Card: avatar, candidate name, current title, location, time in stage ("7d",
  amber when over SLA), next interview chip, offered salary chip in offer
  stages, submitted icon.
- Drag and drop between and within columns (`@hello-pangea/dnd` as deals do);
  drop runs flows.md §2.
- **Rejected** column is last and collapsed to a narrow strip with its count;
  click expands it. Cards show the reason.
- Toolbar: search within the board, "Show rejected" toggle, "Add candidates".
- Empty board: "No candidates yet — Add candidates or Import".

### Application panel (E06)

Right sheet (~520px) over the blurred board, URL keeps `?application=id`:
1. Header: avatar, candidate name (link to profile), current title, "Job at
   Client"; quick actions Call · Email · WhatsApp.
2. **Stage** select + "In this stage for 7d"; submission line "Submitted by Jane
   Doe on Nov 22, 2026" (send icon). Rejected: reason + "Reopen".
3. **Interviews**: list with date, format, interviewers, status; "Schedule
   interview"; past ones show "Log outcome" or rating stars + feedback.
4. **Offer** (when any): latest offer salary, start date, status; "New offer".
5. **Placement** (when placed): fee, guarantee end, invoice status.
6. **Stage history**: vertical timeline — stage, date, by whom; rejection
   reasons inline.
7. **Notes about this application**: composer + list (filtered by
   `application_id`).
8. Footer: "Remove from pipeline" (deletes the application after confirm).

### Dialogs (E06/E07)

- **Reject**: reason select*, note. Buttons Reject / Cancel.
- **Schedule interview**: date*, time*, duration, format, location/link,
  interviewers, notes. Buttons Schedule / Skip.
- **Log interview outcome**: status, outcome, rating, feedback.
- **Offer**: salary*, start date, status, notes. Save / Skip.
- **Placement**: salary*, start date*, fee %, fee amount (live), guarantee end,
  credited recruiter. "Confirm placement".
- **Job filled**: see flows.md §6.
- **Add candidates**: search box (name, title, skill), result list with
  checkboxes and "already in job" badges, "Add N candidates".

## Candidate profile (E08)

Two columns: main (2/3) + aside (1/3).

Main:
1. **Header**: avatar, name, pronouns; "Title at Current company"; location;
   chips "Expects $117,000", "Available now" / "Available from Jan 5"; skill
   tags; status badge.
2. **Quick actions**: Call · WhatsApp · Email · LinkedIn · Log activity (flows.md §10).
3. **Applications (N)** + "Add to job": one row per application — job, client,
   stage select (inline move), "in this stage for 13d", next interview, link to
   open the panel on the job board.
4. **Tasks** + "Add task".
5. **Activity**: note composer with type chips, then the typed note feed.

Aside: Edit candidate, status, contact details (emails, phones, LinkedIn),
resume (file link + "View text"), consent (legal basis, date, source),
background, added on / last activity, recruiter, tags, Export vCard, Merge with a
duplicate.

Candidate form (create/edit sheet): Identity (pronouns, first*, last*), Profile
(title, current company, location, skills, available from, expected salary,
LinkedIn), Resume (file, pasted text), Contact (emails, phones), Consent (legal
basis, source, date), Misc (background, recruiter*). Duplicate warning inline
(flows.md §9).

## Candidates list — search your database (E09)

- Left filter rail: Skills (top 10 + "More skills" search), Location (text),
  Availability (Now, ≤30 days, ≤90 days), Candidate status, Source, Tags,
  Recruiter, "In a pipeline / Not in any pipeline".
- Top: full-text search box (names, titles, skills, locations, resume text,
  notes), sort (last activity, name, added), Import CSV, Export, Create candidate.
- Rows: avatar, name, status, "Title at Company · Location", skill chips (+N),
  active applications count, last activity.
- Bulk actions on selection: **Add to job**, Tag, Export, Delete.
- Notes match: when the hit comes from a note, the row shows the matching snippet.

## Clients (E03)

**Clients list**: grid or table — name, industry, open jobs, fee % and type,
recruiter. Filters: industry, size, recruiter, "Has open jobs".

**Client page**: header (logo, name, industry, website, phone), terms card "18% ·
Contingency · Exclusive · 90-day guarantee" (Edit). Tabs:
- **Jobs**: the client's jobs with status and pipeline mini-bar; "New job"
  prefilled with the client.
- **Hiring managers**: client contacts (name, title, email, phone, jobs they own);
  "Add hiring manager".
- **Submissions**: the submission log for this client — date, candidate, job,
  submitted by, current stage (badge).
- **Placements**: candidate, job, start, fee, guarantee end, invoice status.
- **Activity**: notes on the client's contacts and applications.

Client form adds **Commercial terms**: Fee %* (prefilled from settings),
Contingency / Retained (+ retainer amount), Exclusive, Guarantee days
(placeholder = settings default).

## Submissions page (E03)

Filters: period (All, This week, This month, Last 90 days), Client, Job,
Submitted by, "Mine", current stage kind. Table: Submitted on, Candidate, Job,
Client, Submitted by, Current stage (badge coloured by kind), days since
submission. Export CSV. Summary line: "107 submissions · 23 interviews · 6
placements (conversion 5.6%)".

## Settings (E01 + E02)

Left tab list, right content, one Save per tab:

| Tab | Content | Epic |
|---|---|---|
| Branding | App title, logos (existing) | E01 |
| **Pipelines** | Pipeline list + stage editor (pipelines.md) | E02 |
| **Job types** | Job type table (name, pipeline, default employment type, # jobs) | E02 |
| Candidates | Candidate statuses (label + colour), Sources, Rejection reasons ("Position filled" locked) | E01 |
| Activity | Note types, Task types | E01 |
| Clients & placements | Default fee %, Guarantee days, Currency, Industries | E01 |
| Tags | Existing tag manager | E01 |

Stage editor row: drag handle · name input · kind select (with icon) · colour
swatch · SLA days · delete. Below the list: live preview strip of columns, and
validation ("A pipeline needs exactly one Placed stage"). Deleting a stage with
cards opens the move-to dialog.
