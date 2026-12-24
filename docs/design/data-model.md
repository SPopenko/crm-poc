# Data model (v1.1)

Source of truth is the declarative schema in `supabase/schemas/`; migrations are generated from it.
Internal names are kept from the template: `companies` are units, `contacts` are candidates,
`jobs` are vacancies, `sales` are recruiters (users).

```mermaid
erDiagram
    companies ||--o{ jobs : "owns vacancies"
    companies ||--o{ unit_contact_points : "has"
    unit_contact_points ||--o{ jobs : "decision-maker of"
    pipelines ||--|{ pipeline_stages : has
    pipelines ||--o{ jobs : "runs"
    jobs ||--o{ applications : has
    contacts ||--o{ applications : "candidate in"
    contacts ||--o{ candidate_id_aliases : "merged IDs"
    pipeline_stages ||--o{ applications : "current stage"
    applications ||--o{ application_stage_changes : history
    applications ||--o{ interviews : schedules
    applications ||--o{ recommendation_letters : "ends in"
    contacts ||--o{ contact_notes : has
    contacts ||--o{ tasks : has
    sales ||--o{ jobs : "recruiter of"
    sales ||--o{ contacts : "follows"
```

## Tables

| Table | Purpose |
|---|---|
| `companies` | Units: name, `unit_type`, `region`, notes, logo |
| `unit_contact_points` | People in a unit: name, role, phone, email |
| `contacts` | Candidates: identity, `date_of_birth`, `citizenship`, `document_type`, `document_number`, `consent_source`, profile fields, `candidate_code` (UA-/FN-, issued by trigger, immutable), `sales_id` (the recruiter who follows the candidate) |
| `candidate_id_aliases` | A merged-away `candidate_code` and the record it now resolves to |
| `jobs` | Vacancies: title, `position_code`, unit, recruiter (`sales_id`, null while unassigned), `decision_maker_id`, `who_can_apply`, `is_public`, status `active` / `filled` / `cancelled`, `closure_reason` |
| `pipelines`, `pipeline_stages` | The single recruitment pipeline. Stage kinds: `in_progress`, `interview`, `recommended`, `declined` |
| `applications` | One candidate in one vacancy (the board card): stage, `submitted_at`, `submitted_by`, `rejection_reason`, source, UTM fields |
| `application_stage_changes` | Stage history with time in stage |
| `interviews` | Scheduled interviews (internal calendar) with the unit contact point |
| `recommendation_letters` | Issued letter: number, decision date, body, signer, issuer |
| `contact_notes`, `tasks` | Notes and tasks on a candidate, optionally tied to a vacancy |
| `audit_log` | Append-only old and new values for edits, merges, assignments |
| `api_keys` | Keys for the public read-only API (`create_api_key(name)`) |
| `configuration` | Settings: stages are in `pipeline_stages`; lists (decline reasons, sources, unit types, task types, letter template) live here |
| `sales`, `user_invitations` | Users and their role (`administrator`, `disabled`) |

## Views

`companies_summary`, `contacts_summary`, `jobs_summary`, `applications_summary`, `submissions` (every application that
reached the interview stage), `activity_log` and `init_state`. All use `security_invoker` except `init_state`.
The FakeRest provider emulates the same views in the browser (`providers/fakerest/dataProvider.ts`).

## Rules enforced in the database

- `handle_candidate_code` issues the permanent ID from separate UA and FN sequences.
- `current_sales_id()`, `can_work_vacancy()` and `can_work_application()` gate who may move candidates (the vacancy's recruiter or an administrator).
- The `merge_contacts` edge function moves applications, letters, notes, tasks and contact details to the kept record and stores the old ID as an alias.
- Triggers write the audit log; the table has no update or delete policy.
- Only an administrator deletes a candidate or a unit. The stage history is append-only.

## Edge functions

`apply` (public application form), `public_vacancies` (read-only API, API key), `merge_contacts`, `users`,
`update_password`, `postmark` (inbound email), `delete_note_attachments`, `mcp`.
See [public-api.md](../public-api.md) for the public API contract.
