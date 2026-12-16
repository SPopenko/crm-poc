# Recruiting CRM — implementation backlog

> **History.** This describes the first version, replaced by v1.1. Current docs: [`docs/design/`](../../design/README.md) and [`docs/backlog/`](../../backlog/README.md).

Design: [`docs/design/`](../design/README.md). One file per epic below; each epic
has a matching GitHub issue (label `recruiting-epic`). Epic files are the source
of truth; issues mirror them.

## Epics

| ID | Issue | Epic | Wave | Hard depends on | Soft (integrates with) | Size |
|---|---|---|---|---|---|---|
| [E00](E00-foundation.md) | [#5](https://github.com/SPopenko/crm-poc/issues/5) | Foundation: schema, data layer, app shell, contracts | 0 | — | — | L |
| [E01](E01-settings-building-blocks.md) | [#6](https://github.com/SPopenko/crm-poc/issues/6) | Settings: building blocks | 1 | E00 | E02 | S |
| [E02](E02-pipelines-per-job-type.md) | [#7](https://github.com/SPopenko/crm-poc/issues/7) | Pipelines per job type (Settings UI) | 1 | E00 | E01, E05 | M |
| [E03](E03-clients-terms-submissions.md) | [#8](https://github.com/SPopenko/crm-poc/issues/8) | Clients, terms and submissions | 1 | E00 | E04 | M |
| [E04](E04-jobs.md) | [#9](https://github.com/SPopenko/crm-poc/issues/9) | Jobs: list, form, job page | 1 | E00 | E05, E06 | M |
| [E05](E05-kanban-pipeline.md) | [#10](https://github.com/SPopenko/crm-poc/issues/10) | Kanban pipeline for every job | 1 | E00 | E04, E06 | M |
| [E06](E06-application-story.md) | [#11](https://github.com/SPopenko/crm-poc/issues/11) | The full story of each application | 1 | E00 | E05, E08 | M |
| [E07](E07-offers-placements-fees.md) | [#12](https://github.com/SPopenko/crm-poc/issues/12) | Offers, placements and fees | 2 | E00, E06 | E05, E10 | M |
| [E08](E08-candidate-profile.md) | [#13](https://github.com/SPopenko/crm-poc/issues/13) | Candidate profiles with quick actions | 1 | E00 | E06 | M |
| [E09](E09-candidate-search.md) | [#14](https://github.com/SPopenko/crm-poc/issues/14) | Search your candidate database | 1 | E00 | E08 | M |
| [E10](E10-recruiter-dashboard.md) | [#15](https://github.com/SPopenko/crm-poc/issues/15) | A dashboard for recruiters | 1 | E00 | E07 | S |
| [E11](E11-integration-demo-e2e.md) | [#16](https://github.com/SPopenko/crm-poc/issues/16) | Integration: demo data, end-to-end flow, deploy | 3 | all | — | S |

**Hard** = cannot start before it is merged. **Soft** = runs in parallel, meets
the other track at a stub that E00 creates (see Contracts); whoever merges second
wires the real component in, which is a one-line change.

## Dependency graph

```mermaid
graph LR
    E00[E00 Foundation] --> E01[E01 Settings]
    E00 --> E02[E02 Pipelines per job type]
    E00 --> E03[E03 Clients & submissions]
    E00 --> E04[E04 Jobs]
    E00 --> E05[E05 Kanban]
    E00 --> E06[E06 Application story]
    E00 --> E08[E08 Candidate profile]
    E00 --> E09[E09 Candidate search]
    E00 --> E10[E10 Dashboard]
    E06 --> E07[E07 Offers, placements, fees]
    E01 & E02 & E03 & E04 & E05 & E07 & E08 & E09 & E10 --> E11[E11 Integration & e2e]
    E04 -.-> E05
    E05 -.-> E06
    E06 -.-> E08
    E07 -.-> E10
```

## Waves (how to run threads in parallel)

| Wave | Threads in parallel | Starts when |
|---|---|---|
| 0 | E00 | design approved |
| 1 | E01, E02, E03, E04, E05, E06, E08, E09, E10 (up to 9 threads) | E00 merged to `main` |
| 2 | E07 | E06 merged |
| 3 | E11 | all others merged |

Each thread: branch from latest `main`, implement its epic, open a PR that
closes the epic's issue, rebase on `main` before merge. The repo's agent harness
(`#harness`) can be used inside a thread; the epic file is a precise request for
its planner.

## Contracts E00 provides (so wave 1 never blocks)

E00 lands everything shared, so wave-1 tracks only touch files they own:

| Contract | File (created by E00) | Owner afterwards |
|---|---|---|
| All tables, views, seed pipelines/job types, search | `supabase/schemas/*`, migration | E00 only; later schema changes need a new migration and a note in the PR |
| TypeScript types for every resource | `src/components/atomic-crm/types.ts` | append-only for tracks |
| dataProvider methods `moveApplication`, `addCandidatesToJob`, `placeApplication`, `closeJobAsFilled`, `replacePipelineStage`, `switchJobPipeline` for Supabase and FakeRest | `providers/supabase/dataProvider.ts`, `providers/fakerest/` | E00 (tracks may fix bugs) |
| FakeRest generators for all recruiting data | `providers/fakerest/dataGenerator/` | E00, E11 polishes |
| Stage kinds + `onEnterStage(kind)` | `pipelines/stageKinds.ts` | E00 |
| `useStageMove()` hook: runs the dialog for the target kind, then `moveApplication`. Dialog registry with placeholder dialogs | `applications/useStageMove.tsx`, `applications/dialogs/registry.ts` | E06 replaces Reject + Interview dialogs, E07 Offer + Placement |
| Resources registered and routed: jobs, applications, interviews, offers, placements, pipelines, pipeline_stages, job_types, submissions | `root/CRM.tsx`, `layout/` nav | E00 |
| Job page shell with tabs and slots: `JobHeader` (E04), `JobPipelineBoard` (E05), `ApplicationSheet` (E06) | `jobs/JobShow.tsx` + stub files | slot owners |
| Application panel slots `ApplicationOfferSection`, `ApplicationPlacementSection` (E07); candidate profile slot `CandidateApplications` (E08) | `applications/`, `contacts/ContactShow.tsx` | E07, E08 |
| Settings page with tab components as separate files | `settings/SettingsPage.tsx`, `settings/tabs/*.tsx` | E01 (non-pipeline tabs), E02 (Pipelines, Job types) |
| Configuration keys and defaults | `root/defaultConfiguration.ts`, `ConfigurationContext.tsx` | E00 |
| Deals removed | — | — |

## File ownership (wave 1)

| Epic | Owns |
|---|---|
| E01 | `settings/tabs/{Branding,Candidates,Activity,ClientsPlacements,Tags}Tab.tsx` |
| E02 | `settings/tabs/{Pipelines,JobTypes}Tab.tsx`, `pipelines/` UI files (not `stageKinds.ts`) |
| E03 | `companies/`, `submissions/` |
| E04 | `jobs/` except `JobShow.tsx` slots owned by others |
| E05 | `jobs/pipeline/` |
| E06 | `applications/` except `dialogs/Offer*`, `dialogs/Placement*` |
| E07 | `applications/dialogs/Offer*`, `applications/dialogs/Placement*`, `applications/JobFilledDialog.tsx`, `placements/`, `offers/` |
| E08 | `contacts/ContactShow.tsx` + profile sections, `contacts/ContactInputs.tsx`, `notes/` (note types) |
| E09 | `contacts/ContactList*.tsx`, `contacts/ContactListFilter.tsx`, `contacts/duplicates/`, `supabase/functions/merge_contacts/` |
| E10 | `dashboard/` |

## Definition of done (every epic)

- Acceptance criteria in the epic file pass, against FakeRest (`make start-demo`)
  and local Supabase (`make start`).
- `make typecheck`, `make lint`, `make test` green; unit/integration tests per
  `.claude/rules/testing.md` (behaviour, derived from acceptance criteria).
- A Playwright spec for the epic's main happy path when it adds UI (`e2e/`).
- No regression on screens the epic doesn't own.
- PR closes the epic issue and lists any deviation from `docs/design/`.
