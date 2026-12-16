# Recruiting CRM: implementation backlog (v1.1)

Design: [`docs/design/`](../design/README.md) and the v1.1 page of the design canvas (the primary source).
Work is tracked in the [v1.1 milestone](https://github.com/SPopenko/crm-poc/milestone/1); tracker issue #36 holds the
order, the coverage of the 31 requirements and the open questions. Story numbers below are GitHub issues.

## Epics

| Epic | Issue | Stories |
|---|---|---|
| E0 Foundation: data model, IDs, audit log, roles | #37 | #48 to #53 |
| E1 App shell, account and administration | #38 | #54 to #59 |
| E2 Units | #39 | #61, #62 |
| E3 Vacancies | #40 | #63 to #66 |
| E4 Application panel and stage decisions | #41 | #67 to #71 |
| E5 Candidates | #42 | #72 to #77 |
| E6 Public intake: application form and public API | #43 | #78, #79 |
| E7 Submissions | #44 | #81 |
| E8 Dashboard | #45 | #82 |
| E9 Settings | #46 | #84, #85 |
| E10 Integration, clean-up and release | #47 | #86, #87, #88 |

Closed as not planned: #60 (notifications), #80 (candidate account), #83 (manager dashboards by unit).

## Waves

| Wave | Content |
|---|---|
| 0 | Foundation (E0), contract in [v1.1-foundation.md](v1.1-foundation.md) |
| 1 | App shell, units, vacancies, candidates list and record |
| 2 | Stage dialogs and panel, duplicates and import, public form and API, bulk vacancy upload, submissions, dashboard, settings |
| 3 | Clean-up of the first version (#86), end-to-end flows and smoke test (#87), docs (#88) |

## Conventions

- One thread per story or epic, branch from the latest `main`, one pull request per story that starts with `Closes #N`.
- UI stories finish with screenshot proof on the issue (see `.claude/rules/visual-proof.md`).
- Merged pull requests deploy to the hosted app automatically; the smoke test runs after each deploy
  (`scripts/smoke-test.mjs`) and the Playwright suite runs in CI.
- Public GitHub text is domain-neutral: say units, vacancies and position code.

## History

The first version's epics (E00 to E11: agency ATS with fees, placements and pipelines per job type) are kept in
[`docs/v1/backlog/`](../v1/backlog/README.md).
