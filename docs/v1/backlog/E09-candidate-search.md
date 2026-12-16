# E09 — Search your candidate database

**Wave 1 · Hard depends on: E00 · Soft: E08 (profile), E04 (add-to-job picker can be shared)**

## Goal

Find the right profile in the talent pool with full-text search and filters,
add several candidates to a job at once, and keep the database clean of duplicates.

## How it should work

Layout: [screens.md § Candidates list](../design/screens.md#candidates-list--search-your-database-e09).

- Full-text search across names, titles, current company, skills, locations,
  resume text (contacts search document from E00) and notes (notes search
  document; a note hit shows the snippet and links to the candidate).
- Filters: skills (multi, top 10 + search), location, availability (now, ≤30,
  ≤90 days), candidate status, source, tags, recruiter, in a pipeline / not.
  Only `contact_type = candidate` rows.
- Rows: avatar, name, status, title at company · location, skill chips,
  active applications, last activity. Sort by last activity, name, added.
- Bulk actions: **Add to job** (job picker → `addCandidatesToJob`, result
  summary), tag, export, delete.
- **Duplicates**: on create (form and CSV import) detect same email, phone
  digits, LinkedIn URL or normalised full name; inline warning with links;
  import shows a "possible duplicates" count and skips/flags them.
- **Merge**: extend `merge_contacts` edge function and the FakeRest equivalent
  to move applications (skip conflicting jobs), notes, tasks, placements.
- Filters work with FakeRest operators (`supabaseAdapter`) as AGENTS.md requires.

## Acceptance criteria

- [ ] Searching "react london" returns candidates with React skill located in London; a word only present in resume text finds the candidate.
- [ ] Each filter narrows results and combines with search; filters persist in the URL.
- [ ] Select 3 candidates → Add to job → all appear in that job's entry stage.
- [ ] Creating a candidate with an existing email shows the duplicate warning with a link.
- [ ] Merging two candidates keeps both candidates' applications on the survivor.
- [ ] Tests for duplicate matching and filters; e2e: bulk add to job.
