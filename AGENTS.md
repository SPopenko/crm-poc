# AGENTS.md

## Project Overview

A recruiting CRM and applicant tracking system built on the Atomic CRM template (React, shadcn-admin-kit, Supabase): units, vacancies, candidates, a pipeline board per vacancy, tasks, notes and email capture.

## Glossary

The UI, API, database and code use the same names.

| Term | Table | Meaning |
| --- | --- | --- |
| Unit | `units` | The organisation that opens vacancies |
| Contact point | `unit_contact_points` | A person to reach at a unit; can be a vacancy's decision maker |
| Vacancy | `vacancies` | An open position of a unit |
| Candidate | `candidates` | A person who applies |
| Application | `applications` | A candidate in a vacancy, at a pipeline stage |
| Recruiter, Administrator | `staff` | The people who sign in to the CRM |

## Where Decisions and Documentation Live

| Question | Place | Written by |
| --- | --- | --- |
| Why did we decide this? | `adr/` | The session or agent that makes the decision |
| How does it work now? | `doc/src/content/docs/` (`developers/`, `users/`) | The change that alters the behavior, in the same pull request |
| How must agents work? | `AGENTS.md`, `.claude/rules/`, `.claude/skills/` | A person, or an agent when asked |
| A short project fact that none of the above shows | `MEMORY.md` | The harness `documentator` agent |

- Read the records in `adr/` that touch your subject before a structural change (new pattern, new dependency, departure from a convention, non-obvious schema choice). When you make such a decision, add a record: the `adr-writing` skill has the format. Most changes need none.
- When a change makes a page in `doc/` wrong, correct the page in the same pull request. The page describes the present, so rewrite it; an accepted ADR describes a past decision, so supersede it instead.
- Do not add documents anywhere else.

## Development Commands

### Setup
```bash
make install          # Install dependencies (frontend, backend, local Supabase)
make start            # Start full stack with real API (Supabase + Vite dev server)
make stop             # Stop the stack
make start-demo       # Start full-stack with FakeRest data provider
```

### Testing and Code Quality

```bash
make test             # Run unit tests (vitest)
make typecheck        # Run TypeScript type checking
make lint             # Run ESLint and Prettier checks
```

### Building

```bash
make build            # Build production bundle (runs tsc + vite build)
```

### Database Management

The database schema is defined declaratively in `supabase/schemas/` (source of truth). Migrations in `supabase/migrations/` are auto-generated and should generally not be edited directly — but sometimes manual adjustment is needed (e.g., replacing a DROP+CREATE with an ALTER TABLE RENAME for column renames). Function definitions in `02_functions.sql` must use the exact `pg_dump` format (run `npx supabase db dump --local --schema public`) to avoid phantom diffs.

```bash
npx supabase db diff --local -f <name>  # Generate migration from schema changes
npx supabase migration up --local       # Apply migrations locally
npx supabase db push                    # Push migrations to remote
npx supabase db reset --local           # Reset local database (destructive)
npm run gen:types                       # Regenerate the database types (CI checks them)
npm run check:schema-drift              # Schema files vs migrations (resets the local database)
```

## Architecture

### Technology Stack

- **Frontend**: React 19 + TypeScript + Vite
- **Routing**: React Router v7
- **Data Fetching**: React Query (TanStack Query)
- **Forms**: React Hook Form
- **Application Logic**: shadcn-admin-kit + ra-core (react-admin headless)
- **UI Components**: Shadcn UI (`base-vega` style) + Base UI
- **Styling**: Tailwind CSS v4
- **Backend**: Supabase (PostgreSQL + REST API + Auth + Storage + Edge Functions)
- **Testing**: Vitest

### Directory Structure

```
src/
├── components/
│   ├── admin/              # Shadcn Admin Kit components (mutable dependency)
│   ├── atomic-crm/         # Main CRM application code
│   │   ├── activity/       # Activity logs
│   │   ├── applications/   # Candidate in a vacancy
│   │   ├── apply/          # Public application form
│   │   ├── candidates/     # Candidates (includes CSV import/export)
│   │   ├── dashboard/      # Dashboard widgets
│   │   ├── dataImport/     # CSV import of units
│   │   ├── filters/        # List filters
│   │   ├── layout/         # App layout components
│   │   ├── letters/        # Recommendation letters
│   │   ├── login/          # Authentication pages
│   │   ├── misc/           # Shared utilities
│   │   ├── notes/          # Note management
│   │   ├── pipelines/      # Pipeline and stages
│   │   ├── providers/      # Data providers (Supabase + FakeRest)
│   │   ├── root/           # Root CRM component
│   │   ├── search/         # Global search
│   │   ├── settings/       # Settings page
│   │   ├── staff/          # Recruiters and administrators
│   │   ├── submissions/    # Submissions list
│   │   ├── tags/           # Tag management
│   │   ├── tasks/          # Task management
│   │   ├── units/          # Units and their contact points
│   │   └── vacancies/      # Vacancies and the pipeline board
│   ├── supabase/           # Supabase-specific auth components
│   └── ui/                 # Shadcn UI components (mutable dependency)
├── hooks/                  # Custom React hooks
├── lib/                    # Utility functions
├── test/                   # Test setup and helpers
├── App.tsx                 # Application entry point
└── PublicApply.tsx         # Public application form root

supabase/
├── functions/              # Edge functions (see Edge Functions below)
├── migrations/             # Database migrations (auto-generated, do not edit directly)
└── schemas/                # Declarative schema (source of truth for DB structure)
```

### Key Architecture Patterns

For more details, check out the doc/src/content/docs/developers/architecture-choices.mdx document.

#### Mutable Dependencies

The codebase includes mutable dependencies that should be modified directly if needed:
- `src/components/admin/`: Shadcn Admin Kit framework code
- `src/components/ui/`: Shadcn UI components

#### Configuration via `<CRM>` Component

The `src/App.tsx` file renders the `<CRM>` component, which accepts props for domain-specific configuration:
- `title`, `lightModeLogo`, `darkModeLogo`: Branding
- `candidateStatuses`, `candidateSources`, `rejectionReasons`, `closureReasons`, `unitTypes`, `noteTypes`, `taskTypes`: Business lists
- `letterTemplate`, `currency`

Props override the code defaults; a configuration saved from the Settings page wins over both. See `doc/src/content/docs/developers/customizing.mdx`.

#### Runtime Configuration

Deployment settings (Supabase URL and key, inbound email, etc.) are not inlined in the bundle, so one build can be deployed to any environment. The app reads them from `config` (`src/components/atomic-crm/root/config.ts`) from `window._atomicCrmConfig`, set by the `config.js` that `index.html` loads first. `scripts/renderRuntimeConfig.ts` renders that file from the `VITE_*` variables: its Vite plugin serves it in dev and writes it in builds, and deployments overwrite it with `node scripts/renderRuntimeConfig.ts dist/config.js`. Unit tests set `window._atomicCrmConfig` directly. To add a setting, add it to `RuntimeConfig` and to `ENV_KEYS` in that script; don't read `import.meta.env.VITE_*` directly.

#### Database Views

Complex queries are handled via database views to simplify frontend code and reduce HTTP overhead. For example, `candidates_summary` provides aggregated candidate data including task counts.

#### Database Triggers

User data syncs between Supabase's `auth.users` table and the CRM's `staff` table via triggers (see `supabase/schemas/04_triggers.sql`).

#### Edge Functions

Located in `supabase/functions/`:
- `users`, `update_password`: user management (creating/updating users, account disabling) and password reset
- `merge_candidates`: merging duplicate candidates
- `delete_note_attachments`: deleting files that no record uses any more
- `apply`: public application form backend
- `public_vacancies`: public read-only vacancies API
- `postmark`: inbound email webhook
- `mcp`: MCP server for AI assistants

#### Data Providers

Two data providers are available:
1. **Supabase** (default): Production backend using PostgreSQL
2. **FakeRest**: In-browser fake API for development/demos, resets on page reload

When using FakeRest, database views are emulated in the frontend. Test data generators are in `src/components/atomic-crm/providers/fakerest/dataGenerator/`.

#### Filter Syntax

List filters follow the `ra-data-postgrest` convention with operator concatenation: `field_name@operator` (e.g., `first_name@eq`). The FakeRest adapter maps these to FakeRest syntax at runtime.

## Development Workflows

### Path Aliases

The project uses TypeScript path aliases configured in `tsconfig.json` and `components.json`:
- `@/components` → `src/components`
- `@/lib` → `src/lib`
- `@/hooks` → `src/hooks`
- `@/components/ui` → `src/components/ui`

### Adding Custom Fields

When modifying candidate or unit data structures:
1. Edit the relevant schema file in `supabase/schemas/` (table in `01_tables.sql`, views in `03_views.sql`, etc.)
2. Generate a migration: `npx supabase db diff --local -f <name>`
3. Apply it: `npx supabase migration up --local`
4. Update the CSV sample of the resource: `src/components/atomic-crm/candidates/candidates_export.csv`, `src/components/atomic-crm/dataImport/units_sample.csv` or `src/components/atomic-crm/vacancies/import/vacancies_sample.csv`
5. Update the matching import function: `src/components/atomic-crm/candidates/useCandidateImport.tsx`, `src/components/atomic-crm/dataImport/useUnitImport.ts` or `src/components/atomic-crm/vacancies/import/useVacancyImport.ts`
6. If using FakeRest, update data generators in `src/components/atomic-crm/providers/fakerest/dataGenerator/`
7. Don't forget to update the related view (`candidates_summary`, `units_summary`) in `03_views.sql`
8. Don't forget the export functions
9. Don't forget the candidate merge logic
10. If the new field stores files uploaded to the attachments bucket, add its column to the reference list in `supabase/functions/_shared/unreferencedFiles.ts`, otherwise a file it shares with a note gets deleted when that note drops it

### Running with Test Data

Import `test-data/candidates.csv` via the Candidates page → Import button.

### Git Hooks

- Pre-commit: Lints and formats the staged files (`eslint --fix`, `prettier --write`). The commit is rejected if ESLint reports errors or warnings.

### Accessing Local Services During Development

- Frontend: http://localhost:5173/
- Supabase Dashboard: http://localhost:54323/
- REST API: http://127.0.0.1:54321
- Storage (attachments): http://localhost:54323/project/default/storage/buckets/attachments
- Inbucket (email testing): http://localhost:54324/

## Important Notes

- `src/components/atomic-crm` is about 40,000 lines of TypeScript without tests and stories
- Modify files in `src/components/admin` and `src/components/ui` directly - they are meant to be customized
- Unit tests can be added in the `src/` directory (test files are named `*.test.ts` or `*.test.tsx`)
- User deletion is not supported to avoid data loss; use account disabling instead
- Filter operators must be supported by the `supabaseAdapter` when using FakeRest
- `.npmrc` sets `min-release-age`, so npm refuses a version published too recently: never override it to install a fresher one
- Optional terse output for solo work: the `concise-dev` style ships at `.claude/styles/concise-dev.md`. To enable it just for yourself, copy it into `.claude/output-styles/` (or `~/.claude/output-styles/`) and run `/output-style concise-dev`, or set `"outputStyle": "concise-dev"` in your own `.claude/settings.local.json`. It is not enabled in the committed `settings.json`.
