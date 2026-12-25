# Recruiting CRM: design (v1.1)

The design source of truth is the **v1.1 page of the design canvas**:
https://claude.ai/artifact/Msf3c8QG7EifSbVJ8aKVSC. It holds the clickable prototypes of every screen, the
requirements table and the decisions D1 to D24. When this folder and the canvas disagree, the canvas wins.

Implementation tracks the [v1.1 milestone](https://github.com/SPopenko/crm-poc/milestone/1)
(tracker issue #36); see [`docs/backlog/`](../backlog/README.md).

| Document | What it covers |
|---|---|
| [requirements.md](requirements.md) | The 31 requirements and decisions D1 to D24, mirrored from the canvas |
| [data-model.md](data-model.md) | Tables, views, rules and edge functions of v1.1 |
| [data-handling.md](data-handling.md) | Rules for files, personal data, the audit log and inbound email |
| [../public-api.md](../public-api.md) | The public read-only API |
| [../import-json-format.md](../import-json-format.md) | Format of "Import from JSON" |
| [../v1/](../v1/README.md) | The first version (agency ATS with fees and placements), kept as history |

## What v1.1 is

Units own vacancies. Any recruiter can take an unassigned vacancy and work its candidates through one recruitment
pipeline (Applied, Screening call, Documents check, Tests, Interview, Recommended, Declined). Candidates apply in the
CRM-hosted form (UK, EN, ES, PT), which other sites reach through the public read-only API. A candidate gets a permanent
ID (`UA-` or `FN-` format), duplicates are merged from the record, and the Recommend step issues a letter from a template.
Nothing in the system pays or credits a recruiter.

Beyond the MVP (several pipelines, multi-level unit hierarchy, candidate reservation, contract signing, cross-vacancy board,
access approval) is on the v2 page of the canvas.

## Glossary

| Term | Meaning | Stored in |
|---|---|---|
| Unit | An organisation unit with open vacancies | `companies` (UI "Unit") |
| Vacancy | A position of a unit with N openings | `jobs` (UI "Vacancy") |
| Candidate | A person who applies, with a permanent ID | `contacts` |
| Application | One candidate in one vacancy: the board card | `applications` |
| Submission | The first entry of an application into the interview stage | `submissions` view |
| Recommendation | The Recommended stage plus its letter | `recommendation_letters` |
| Recruiter | A CRM user | `sales` |
