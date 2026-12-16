# v1.1 requirements

Mirror of the requirements table on the v1.1 page of the design canvas
(https://claude.ai/artifact/Msf3c8QG7EifSbVJ8aKVSC, artboard "v1.1 overview and decisions").
The canvas wins on any conflict. Each row names the artboard and the story that implements it
([milestone 1](https://github.com/SPopenko/crm-poc/milestone/1)).

| # | Requirement | Artboard | Story |
|---|---|---|---|
| 1 | Application through a form; source recorded | Application form | #78 |
| 2 | Manual creation and editing with a change log | New candidate, Candidate record | #74, #50 |
| 3 | Form in EN / ES / PT (and UK); CRM interface UA / EN | Application form | #78, #54 |
| 4 | Duplicate search and merge | Duplicate merge | #75 |
| 5 | Single record with application timeline | Candidate record | #73, #77 |
| 6 | Unique ID, separate format for foreign nationals | Candidate record | #49 |
| 7 | Vacancy for a unit, lifecycle and closure reason | Vacancies, Vacancy page | #63, #64 |
| 8 | Profile from the form and recruiter additions | Candidate record | #73 |
| 9 | One recruiter per candidate, replacement logged | Candidate record | #73, #50 |
| 10 | Interview, recommendation letter template | Settings, stage move dialogs | #68, #69, #70, #85 |
| 11 | Roles and user administration | Account menu, Users | #52, #58 |
| 12 | Vacancy pipeline board with days in stage | Vacancy page, Pipeline tab | #65 |
| 13 | Public read-only API: vacancies and form URL | not drawn | #79 |
| 14 | Bulk vacancy operations | Vacancies, Import CSV and bulk actions | #66 |
| 15 | Internal interview calendar | Stage move dialogs | #68 |
| 16 | Email and password sign-in | Profile | #56, #57 |
| 17 | Dashboard: my vacancies, activity, interviews, tasks | Dashboard | #82 |
| 18 | Candidate search and bulk "Add to vacancy" | Candidates | #72, #71 |
| 19 | Application side panel | Vacancy pipeline panel | #67 |
| 20 | Activity timeline with notes and quick actions | Candidate record | #77 |
| 21 | Tasks with due dates | Record, Dashboard | #77, #82 |
| 22 | Unit page with contact points | Units, Unit page | #61, #62 |
| 23 | Submissions log | Submissions | #81 |
| 24 | Vacancy page; closing as Filled declines the rest | Vacancy page | #64, #69 |
| 25 | Settings | Settings | #84, #85 |
| 26 | Automatic duplicate flag and merge from the record | Candidate record | #75 |
| 27 | Consent to data processing | New candidate, Candidate record | #74 |
| 28 | Global search (Ctrl K) | Header | #55 |
| 29 | Candidate CSV import and export | Candidates | #76 |
| 30 | Account menu and profile | Profile | #56 |
| 31 | Import from JSON | Import from JSON | #59 |

Story numbers are the GitHub issues of the v1.1 backlog; match by title when in doubt.

## Decisions

| ID | Decision |
|---|---|
| D1 | Units are a flat list that owns vacancies. Every recruiter sees every unit and vacancy. |
| D2 | The public form is in UK, EN, ES, PT; the CRM interface is in UA and EN. |
| D3 | ID format `UA-004127-3` and `FN-000213-K`: separate sequences with a check character. A later citizenship change does not change the ID. |
| D4 | Duplicates are merged from the record only. No live duplicate check on New candidate or the form; imports tag likely duplicates. |
| D5 | Merge keeps one record; notes, applications, tasks and contacts move over; the deleted record's ID stays as a searchable alias. |
| D6 | The audit log is append-only and records old and new values for every edit, merge, assignment and recruiter change. |
| D7 | A vacancy is Active, then Filled or Cancelled. No reopening; "Duplicate as new" instead. |
| D8 | A vacancy has one working recruiter. Any recruiter can take an unassigned vacancy; an administrator can reassign it. Only the working recruiter moves its candidates and issues the letter. |
| D9 | Two roles: Administrator and Recruiter. |
| D10 | One recruitment pipeline for every vacancy, edited by the administrator in Settings. Several pipelines are v2. |
| D11 | The pipeline is a tab of the vacancy page. A cross-vacancy board is v2. |
| D12 | No payments, fees or benefits for recruiters anywhere in the system. |
| D13 | MVP scope is the agreed proposal; integrations, an inbound API, AI and post-hire phases stay out. |
| D14 | The public API is read-only and sits behind an API key. |
| D15 | Candidates apply only in the CRM-hosted form; other sites redirect to it. |
| D16 | No stage time limits. Cards show a plain days-in-stage counter. |
| D17 | Core CRM features from v1 stay: dashboard, search with bulk add, application panel, timeline, tasks, contact points, submissions, settings lists. |
| D18 | Desktop first. The public form, Candidates and the record work at phone width. |
| D19 | Export stays for candidates, vacancies, units, submissions and users. |
| D20 | A submission starts at the interview stage; Recommended or Declined closes it. |
| D21 | Closing as Filled offers to decline the remaining candidates with the reason "Vacancy filled". |
| D22 | Navigation follows the template: Dashboard, Vacancies, Candidates, Units, Submissions; the avatar menu holds Profile, Users, Settings, Import from JSON and Logout. |
| D23 | No stage entry requirements; any stage move is allowed. |
| D24 | Screens follow the recruitment template with our domain words. |
