# Import from JSON: file format

Avatar menu > Import from JSON (administrators). One JSON file, see `src/components/atomic-crm/misc/import-sample.json`.

Sections (all optional, but the file must hold at least one record). Vacancies and the pipeline are not imported.

| Section | Required fields | Notes |
|---|---|---|
| `staff` (users) | `id`, `email`, `first_name`, `last_name` | An existing email is reused. Imported users are not administrators. |
| `units` (units) | `id`, `name` | Optional `description`, `city`, `country`, `address`, `website`, `phone_number`, `unit_type` (stored value, not checked against Settings), `region`, `notes`, `staff_id`, `created_at`, and `contact_points`: a list of `{ name, role?, phone?, email? }`. |
| `candidates` (candidates) | `id`, `first_name`, `last_name` | Optional `title`, `background`, `linkedin_url`, `date_of_birth`, `citizenship`, `civilian_job`, `city`, `document_type`, `document_number`, `gender` (`male`, `female` or `nonbinary`), `emails` (`[{ email, type }]`), `phones` (`[{ number, type }]`), `tags`, `staff_id`, `current_company` (the employer's name, stored as text), `created_at` (first seen), `updated_at` (last seen). The candidate ID is issued by the database. |
| `notes` | `candidate_id`, `staff_id`, `text`, `date` | `candidate_id` refers to a `candidates[].id` of the same file. Optional `attachments`: `[{ url, name }]`; only web URLs are kept. |
| `tasks` | `candidate_id`, `staff_id`, `text` | Optional `due_date`, `done_date`. |

Candidates never create Units; only the `units` section does. Older files that link a candidate with `unit_id` still work: without `current_company`, the candidate gets the name of the unit of the same file with that `id`.

`tags` is a list of tag names. A tag is matched by name and created when missing.

`id` values in the file only link records to each other; the database assigns its own.

A candidate that shares a document number or a phone with an existing record (or with an earlier one in the file) gets the `possible-duplicate` tag; it is still imported.

A file that is not valid JSON, or that holds an invalid record, is refused as a whole and nothing is imported.
