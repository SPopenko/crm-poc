# Import from JSON: file format

Avatar menu > Import JSON (administrators). One JSON file, see `src/components/atomic-crm/misc/import-sample.json`.

Sections (all optional, but the file must hold at least one record). Vacancies and the pipeline are not imported.

| Section | Required fields | Notes |
|---|---|---|
| `sales` (users) | `id`, `email`, `first_name`, `last_name` | An existing email is reused. Imported users are not administrators. |
| `companies` (units) | `id`, `name` | Optional `unit_type`, `region`, `notes`, `sales_id`, and `contact_points`: a list of `{ name, role?, phone?, email? }`. |
| `contacts` (candidates) | `id`, `first_name`, `last_name` | Optional `date_of_birth`, `citizenship`, `civilian_job`, `city`, `document_type`, `document_number`, `gender`, `emails`, `phones`, `tags`, `sales_id`. The candidate ID is issued by the database. |
| `notes` | `contact_id`, `sales_id`, `text`, `date` | `contact_id` refers to a `contacts[].id` of the same file. |
| `tasks` | `contact_id`, `sales_id`, `text` | Optional `due_date`, `done_date`. |

`id` values in the file only link records to each other; the database assigns its own.

A candidate that shares a document number or a phone with an existing record (or with an earlier one in the file) gets the `possible-duplicate` tag; it is still imported.

A file that is not valid JSON, or that holds an invalid record, is refused as a whole and nothing is imported.
