# Recruiting CRM — design

> **History.** This describes the first version, replaced by v1.1. Current docs: [`docs/design/`](../../design/README.md) and [`docs/backlog/`](../../backlog/README.md).

Status: **draft, awaiting approval** (2026-12-06). Nothing here is implemented yet.

This folder turns the Atomic CRM template into a recruitment CRM + ATS for an
agency (or an in-house talent team, by configuration). It is the source of truth
that the implementation threads in [`docs/backlog/`](../backlog/README.md) build from.

| Document | What it covers |
|---|---|
| [data-model.md](data-model.md) | Tables, views, configuration keys, ERD, what changes in the existing schema |
| [pipelines.md](pipelines.md) | Configurable pipelines per job type: stage kinds, editing rules, migration of jobs |
| [flows.md](flows.md) | Business flows: stage transitions, submissions, interviews, offers, placements, job filled, duplicates |
| [screens.md](screens.md) | Every screen and dialog: layout, fields, actions, empty states |
| [mockups/](mockups/README.md) | Visual mock-ups (sources of the design canvas https://claude.ai/artifact/Pqbvj1PDnfQGgAdFzapUC2) |

## Scope (the nine features asked for)

| # | Feature | Where it is designed | Backlog epic |
|---|---|---|---|
| 1 | A dashboard for recruiters | screens.md § Dashboard | E10 |
| 2 | A Kanban pipeline for every job | screens.md § Job pipeline, flows.md § Moving a card | E05 |
| 3 | The full story of each application | screens.md § Application panel, flows.md | E06 |
| 4 | Offers, placements and fees | flows.md § Offer, Placement, Job filled | E07 |
| 5 | Candidate profiles with quick actions | screens.md § Candidate profile | E08 |
| 6 | Search your candidate database | screens.md § Candidates list, flows.md § Duplicates | E09 |
| 7 | Clients, terms and submissions | screens.md § Clients, Submissions | E03 |
| 8 | Building blocks, not modules | screens.md § Settings, data-model.md § Configuration | E01 |
| 9 | Pipeline configurable per job type, in the UI | pipelines.md, screens.md § Settings › Pipelines | E02 |

Jobs management (list, create, edit, job page shell) is not on the list but every
feature hangs off it, so it is its own epic (E04).

Reference material reviewed: the Marmelab recruitment landing page
(`marmelab.com/atomic-crm/industries/recruitment/`) and its public demo
(`marmelab.com/atomic-crm-recruitment-demo/`), plus this repository's code. The
demo has **one global pipeline**; feature 9 (pipeline per job type) is our main
departure from it.

## Glossary

| Term | Meaning | Stored in |
|---|---|---|
| Candidate | A person we may place | `contacts` with `contact_type = 'candidate'` |
| Client contact / hiring manager | A person at a client | `contacts` with `contact_type = 'client_contact'` and `company_id` |
| Client | A company that pays fees | `companies` (UI label "Client") |
| Job | An opening at a client (N openings) | `jobs` (new) |
| Job type | A category of job that picks a pipeline (e.g. "Tech – permanent") | `job_types` (new) |
| Pipeline | An ordered list of stages | `pipelines` + `pipeline_stages` (new) |
| Stage kind | What a stage *means*: `active`, `submitted`, `interview`, `offer`, `placed`, `rejected` | `pipeline_stages.kind` |
| Application | One candidate in one job's pipeline — the Kanban card | `applications` (new) |
| Submission | The moment an application first reaches a `submitted`-kind stage | columns on `applications` + `submissions` view |
| Interview | A scheduled meeting for an application | `interviews` (new) |
| Offer | Salary + start date proposed to a candidate | `offers` (new) |
| Placement | A hire, with fee and guarantee | `placements` (new) |
| Recruiter | A CRM user | `sales` (UI label "Recruiter"/"Team") |

## Key design decisions

Each decision below is final for the POC unless the reviewer objects.

1. **Reuse `contacts` and `companies`, rename in the UI only.** Candidates and
   hiring managers both live in `contacts`, told apart by `contact_type`. This
   keeps import/export, merge, notes, tasks, tags, avatars and global search,
   which are the most expensive parts of the template to rebuild. Table names stay
   in English as they are; UI labels change.
2. **Remove `deals` and `deal_notes`.** Deals are one card per opportunity; an
   application is one card per candidate × job, with history. Bending deals into
   that shape costs more than new tables. The repo's `delete-initial-resource`
   skill removes them in the foundation epic.
3. **Pipelines are tables, not JSON settings.** Applications reference a stage by
   foreign key, so renaming or reordering a stage never orphans cards, and each
   job type can point at a different pipeline. Simple option lists (sources,
   rejection reasons, statuses…) stay in the existing `configuration` JSON.
4. **Stage kinds drive behaviour, stage names are free text.** Rename, add or
   reorder stages without code changes; the kind decides what happens on entry
   (log submission, offer to schedule an interview, ask for offer/placement
   details, ask for a rejection reason).
5. **Business rules live in the frontend data layer.** Per the repo's
   backend-dev skill (prefer frontend), stage moves go through one custom
   dataProvider method (`moveApplication`) that writes the application, its
   stage history row and the submission stamp. It works the same against
   Supabase and FakeRest, so the in-browser demo shows the full behaviour.
   The database adds views for aggregated reads (as the template already does
   with `contacts_summary`).
6. **One job page with tabs** (Pipeline, Details, Activity) and the application
   opens as a **side panel** over the board (URL `#/jobs/:id/show?application=:appId`),
   like the reference demo, so the board stays in context.
7. **Interviews are a dedicated table**, not tasks: they need time, duration,
   format, interviewers, outcome and feedback, and they feed the dashboard's
   "Upcoming interviews". Follow-up tasks stay tasks and can point at an application.
8. **Fees are computed, then stored.** On placement the fee is computed from
   `job.fee_percent ?? client.fee_percent ?? settings.defaultFeePercent` and the
   salary, shown for confirmation, then stored on the placement so later term
   changes don't rewrite history.
9. **Security is out of scope for the POC.** New tables get the template's
   standard "authenticated users can do everything" policies and the `sales_id`
   auto-set trigger, nothing more. No candidate/hiring-manager logins.
10. **Single currency, set in Settings** (template already has `currency`).

## Out of scope for this POC

Job board posting, resume parsing, email/calendar sync, invoicing, candidate
portal, client portal, GDPR erasure workflow (we only record consent),
multi-currency, permissions per role, reporting beyond the dashboard.
