// Descriptions of the SQL tools, as the model reads them. Kept apart from
// index.ts so that tests can check the SQL examples: each line `- "..."` is one.

export const QUERY_DESCRIPTION = `Read data from the user's CRM instance using SQL SELECT queries.

IMPORTANT: Before using this tool, you MUST call the get_schema tool first to understand what tables and columns are available in the database.

Use this tool when the user asks about their CRM data such as:
- Candidates (candidates), units (units), vacancies (vacancies)
- Applications, their pipeline stages, interviews and recommendation letters
- Customer interactions and notes
- Tasks and follow-ups
- Custom fields and metadata

Row Level Security (RLS) is enforced - queries automatically return only data the authenticated user has permission to access.

Use the *_summary views (candidates_summary, units_summary) for queries that need aggregated data or search capabilities.

To filter by the current user, if the table has a staff_id column, add a WHERE staff_id = current_staff_id() clause to your query.

String comparisons are case-sensitive in this tool, including on citext columns (units.website, staff.email): use ILIKE or lower() for case-insensitive matching.

Only common aggregate, window, string, date, JSON and text search functions can be called. Results are limited to 1000 rows.

This tool only supports SELECT queries, executed in a read-only transaction. For INSERT, UPDATE, or DELETE operations, use the mutate tool.

Examples:
- "SELECT id, first_name, last_name, email_fts FROM candidates_summary WHERE email_fts LIKE '%@unit.com%'"
- "SELECT title, unit_name, active_count FROM vacancies_summary WHERE status = 'active' ORDER BY active_count DESC"
- "SELECT COUNT(*) as total_tasks, type FROM tasks WHERE done_date IS NULL GROUP BY type"
- "SELECT id, text, type, due_date FROM tasks WHERE staff_id = current_staff_id() AND done_date IS NULL ORDER BY due_date"
- "SELECT c.first_name, c.last_name, c.current_company, v.title as vacancy FROM candidates c JOIN applications a ON a.candidate_id = c.id JOIN vacancies v ON v.id = a.vacancy_id WHERE v.status = 'active'"`;

export const MUTATE_DESCRIPTION = `Create, update, or delete data in the user's CRM instance using SQL.

IMPORTANT: Before using this tool, you MUST call the get_schema tool first to understand what tables and columns are available in the database.

Use this tool for data modifications such as:
- Creating new candidates, units, vacancies, tasks, or notes
- Updating existing records
- Deleting records

Row Level Security (RLS) is enforced - mutations only affect data the authenticated user has permission to modify.

IMPORTANT: Don't specify staff_id in INSERT or UPDATE statements, except for vacancies — a database trigger sets it to the authenticated user.
A new vacancy stays unassigned (staff_id NULL) unless the INSERT sets staff_id = current_staff_id(). Set it when the user wants to work the vacancy themselves: only its recruiter or an administrator can add candidates to it.

String comparisons in WHERE clauses are case-sensitive in this tool, including on citext columns (units.website, staff.email): use ILIKE or lower() for case-insensitive matching.

For read-only queries, use the query tool instead.

Examples:
- "INSERT INTO candidates (first_name, last_name, email_jsonb) VALUES ('John', 'Doe', '[{"email":"john@example.com","type":"Work"}]')"
- "UPDATE vacancies SET status = 'cancelled' WHERE id = 123"
- "DELETE FROM tasks WHERE id = 456"`;
