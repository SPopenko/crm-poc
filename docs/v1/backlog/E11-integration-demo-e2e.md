# E11 — Integration: demo data, end-to-end flow, deploy

**Wave 3 · Hard depends on: all other epics**

## Goal

Ship the POC: one coherent demo, one end-to-end test of the whole recruiting
flow, docs updated, deployed to GitHub Pages + Supabase.

## How it should work

- Replace remaining stubs and placeholder dialogs; remove dead code.
- Polish FakeRest data so every screen looks realistic (names, salaries in the
  settings currency, activity text matching stages).
- Supabase demo seed script (optional) for the hosted project.
- E2E "recruiter day" spec: create client with terms → create job (job type
  Tech) → add candidates → move to submitted (appears in Submissions) → schedule
  interview → log outcome → offer → place (fee checked) → job filled → dashboard
  shows the placement.
- Update README/AGENTS.md project overview and `MEMORY.md` business knowledge
  for the recruiting domain; refresh `docs/design/` with any deviations.
- Apply migrations to the hosted Supabase and deploy (existing deploy workflow).

## Acceptance criteria

- [ ] The recruiter-day e2e spec passes locally and in CI.
- [ ] Hosted app at the Pages URL runs the recruiting app with seeded pipelines.
- [ ] No placeholder dialog or stub component remains.
- [ ] Docs reflect the final behaviour.
