# MEMORY

Durable Atomic CRM knowledge. One sentence per bullet, freshest first. Maintained by the `documentator` agent — see [.claude/agents/documentator.md](.claude/agents/documentator.md).

## Business Knowledge

- Core resources: candidates, units, vacancies (pipeline board per vacancy), applications, tasks, notes, tags, and staff (recruiters and administrators).
- Business lists (candidate statuses and sources, decline and closure reasons, unit, note and task types) are not hardcoded: defaults are `<CRM>` props or `defaultConfiguration.ts`, and a configuration saved from the Settings page wins.
- Staff users sync with Supabase `auth.users` via triggers; deletion is unsupported — accounts are disabled instead.
- Aggregated reads use database views (`candidates_summary`, `units_summary`), which FakeRest emulates in the frontend.
- Two interchangeable data providers: Supabase (production) and FakeRest (in-browser demo, resets on reload).
- Filters use `ra-data-postgrest` syntax (`field_name@operator`); operators must be supported by the FakeRest `supabaseAdapter`.
