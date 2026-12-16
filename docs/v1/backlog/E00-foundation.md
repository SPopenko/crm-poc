# E00 — Foundation: schema, data layer, app shell, contracts

**Wave 0 · Hard depends on: none · Blocks: every other epic**

## Goal

Turn the template into an empty-but-coherent recruiting app: the full data model,
both data providers, demo data, renamed navigation, and the stub components and
hooks every feature track plugs into. After E00 the app runs, shows recruiting
data in plain lists, and nine threads can start without touching shared files.

## How it should work

- Top navigation reads **Dashboard · Jobs · Candidates · Clients · Submissions**.
  Deals are gone everywhere (menu, dashboard, activity log, search, import).
- `make start-demo` shows generated recruiting data (clients, hiring managers,
  candidates, jobs of all four job types, applications in every stage,
  interviews, offers, placements, typed notes, tasks).
- `make start` on a fresh local Supabase has the three seeded pipelines and four
  job types; an empty app is usable.
- Each new resource has a working basic list/show (ra-core defaults are fine);
  feature epics replace them.
- Moving an application through `moveApplication` writes stage, history and the
  submission stamp, identically on Supabase and FakeRest.

## Scope

1. **Schema** exactly as [data-model.md](../design/data-model.md): contacts and
   companies columns, `contact_notes.type/application_id`, `tasks.application_id`,
   new tables, views (`jobs_summary`, `applications_summary`, `submissions`,
   `placements_summary`, updated `contacts_summary`/`companies_summary`), search
   documents, standard RLS/grants/`sales_id` triggers, seed pipelines and job types
   ([pipelines.md](../design/pipelines.md)). Generate the migration
   (`npx supabase db diff --local -f recruiting_foundation`).
2. **Remove deals** with the `delete-initial-resource` skill and clean references.
3. **Types** for every resource in `types.ts`.
4. **dataProvider methods** (Supabase + FakeRest): `moveApplication`,
   `addCandidatesToJob`, `placeApplication`, `closeJobAsFilled`,
   `replacePipelineStage`, `switchJobPipeline` — behaviour in [flows.md](../design/flows.md).
   FakeRest emulates the new views.
5. **FakeRest generators** for all recruiting data, consistent (history matches
   current stage, placements match placed applications, submissions match).
6. **Configuration** keys and defaults (data-model.md § Configuration); remove deal keys.
7. **Contracts / stubs** listed in [backlog README](README.md#contracts-e00-provides-so-wave-1-never-blocks):
   `pipelines/stageKinds.ts`, `applications/useStageMove.tsx` + dialog registry
   with placeholder confirm dialogs, `jobs/JobShow.tsx` with tabs and slot stubs,
   ContactShow slot, Settings tab files, resource registration, nav labels.
8. **Labels**: i18n keys for Candidates/Clients/Recruiter etc. (English only).
9. Update CSV import/export samples for contacts and companies with the new
   columns (AGENTS.md "Adding Custom Fields"); drop deals import.

## Out of scope

Any polished UI of the feature epics.

## Acceptance criteria

- [ ] Fresh `npx supabase db reset --local` applies cleanly; seeded pipelines and job types present.
- [ ] No reference to deals remains (`grep -rniE "\bdeals?\b|deal_notes?" src supabase` returns only unrelated text).
- [ ] Demo mode shows ≥20 clients, ≥200 candidates, ≥20 jobs, ≥250 applications, upcoming interviews and ≥5 placements in the last 90 days.
- [ ] Unit tests: `moveApplication` (history row, `stage_entered_at`, submission stamped once, rejection fields set/cleared), `addCandidatesToJob` (skips existing), `placeApplication` (fee computation precedence), `closeJobAsFilled` (bulk reject reason) — run against FakeRest provider.
- [ ] Every new resource opens a list and a show page without errors.
- [ ] Settings page renders all tabs (stubs allowed).
- [ ] typecheck, lint, test green; existing e2e specs that don't involve deals still pass (deal specs removed).
