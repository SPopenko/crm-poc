# Recruiting CRM

A recruiting CRM and applicant tracking system (ATS) for staffing agencies and in-house talent teams. It is built on the open-source [Atomic CRM](https://marmelab.com/atomic-crm) template (React, shadcn-admin-kit, Supabase) and turns its contacts, companies and notes into a recruiter's daily tool: jobs, candidate pipelines, clients, submissions and placements.

**Live demo:** <https://spopenko.github.io/crm-poc/> (hosted on GitHub Pages, backed by a Supabase project seeded with demo data). Ask the project owner for a recruiter login.

This is a proof of concept. It focuses on business behaviour; security hardening and performance tuning are out of scope.

## What it does

- 📊 **Recruiter dashboard**: open jobs, pipeline health, upcoming interviews, recent placements, tasks and latest activity, with a *Mine / Everyone* switch that scopes every widget.
- 💼 **Jobs**: create and manage openings for a client, with job type, openings count, salary range, fee terms and a status (open, on hold, filled or cancelled). Marking a job as filled can reject the remaining candidates in one go.
- 🗂️ **Kanban pipeline per job**: one board per job, with one column per pipeline stage. Drag a card to move a candidate. The dialog that opens depends on the kind of the target stage: a reason when rejecting, an interview to schedule, an offer to record, a placement to confirm.
- ⚙️ **Pipelines per job type**: pipelines and job types are edited in the Settings UI. Each stage has a name and a *kind* (active, submitted, interview, offer, placed, rejected); the kind drives the behaviour. Stages can be renamed, reordered and replaced, and jobs can be switched to another pipeline with a stage mapping.
- 📖 **Application story**: a side panel for each candidate-in-a-job showing its stage history, notes, interviews, offers and placement.
- 🧑‍💼 **Candidates**: profiles with quick actions (call, WhatsApp, email, LinkedIn) that open the note composer pre-filled, their applications, search by skills and other criteria, duplicate detection, merge, tags and CSV import and export.
- 🏢 **Clients**: companies with their hiring managers, fee terms (percentage, guarantee period, retained or contingent), jobs and submissions.
- 📤 **Submissions**: every first entry into a *submitted* stage is recorded automatically and listed globally and per client.
- 🏆 **Offers, placements and fees**: offers with counter-offers, placements with a fee computed from the salary and the applicable fee terms, a guarantee end date and a credited recruiter.
- 🛠️ **Settings**: branding, pipelines, job types, candidate statuses, sources and rejection reasons, note and task types, client and placement defaults (fee percentage, guarantee days, currency, industries), tags.
- 🌍 **Languages**: English, French and Ukrainian, switchable from the app header.
- 📱 **Responsive**: a mobile layout for the main screens, covered by the Playwright suite.
- 🔌 **From the Atomic CRM template**: tasks, notes with attachments, global search, user management, inbound email capture, activity logs, an MCP server and a REST API.

The design documents live in [`docs/design/`](./docs/design/README.md) (data model, pipelines, flows, screens), and the epics that were implemented in [`docs/backlog/`](./docs/backlog/README.md).

### Core concepts

| Concept | What it is |
|---|---|
| Candidate | A contact with type `candidate` |
| Hiring manager | A contact with type `client_contact`, attached to a client |
| Client | A company that pays placement fees |
| Job | An opening at a client, with a job type that selects its pipeline |
| Application | One candidate in one job: the Kanban card |
| Submission | The first time an application reaches a *submitted* stage |
| Placement | A hire, with its fee and guarantee |

## Installation

To run this project locally, you will need the following tools installed on your computer:

- Make
- Node 24 LTS
- Docker (required by Supabase)

Clone your copy of the repository and install the dependencies:

```sh
git clone https://github.com/SPopenko/crm-poc.git
cd crm-poc
make install
```

Start the app locally:

```sh
make start
```

This starts the local Supabase instance (Postgres, REST API and auth, through Docker) and the Vite dev server. Open [http://localhost:5173/](http://localhost:5173/); you will be prompted to create the first user, who becomes the administrator.

To fill the local stack with demo data (jobs, candidates, clients, applications, placements, recruiters), run:

```sh
make seed-demo
```

The script targets the local stack unless `SUPABASE_URL` is set (see the header of [`scripts/seedDemoData.ts`](./scripts/seedDemoData.ts)). It refuses to run on a project that already has jobs; pass `ARGS=--force` to override.

If you only want to look around without Docker or Supabase, `make start-demo` runs the app against an in-browser FakeRest data provider with generated data. The data resets on every page reload.

If you need to debug the backend, you can access the following services:

- Supabase dashboard: [http://localhost:54323/](http://localhost:54323/)
- REST API: [http://127.0.0.1:54321](http://127.0.0.1:54321)
- Attachments storage: [http://localhost:54323/project/default/storage/buckets/attachments](http://localhost:54323/project/default/storage/buckets/attachments)
- Inbucket email testing service: [http://localhost:54324/](http://localhost:54324/)

## Documentation

- Product design and business rules of the recruiting features: [`docs/design/`](./docs/design/README.md), with the implementation epics in [`docs/backlog/`](./docs/backlog/README.md).
- User and developer documentation inherited from Atomic CRM (settings, import, global search, user management, deployment, customizing, migrations...): [`doc/`](./doc/), or online at [https://marmelab.com/atomic-crm/doc/](https://marmelab.com/atomic-crm/doc/). Pages about deals and the original sales workflow describe the template, not this product.

## Testing

The project has four layers of automated tests, all part of the CI (`.github/workflows/check.yml`) except the smoke test, which runs after each deploy.

| Layer | What it covers | Command |
|---|---|---|
| Unit and component tests (Vitest, `app` project) | React components and business logic (pipeline board, application panel, offers and placements, dashboard metrics, settings, search, FakeRest data provider...), run in a real headless Chromium | `make test-app` (or `npm run test:unit:app`) |
| Edge function tests (Vitest, `functions` project) | The Supabase edge functions in `supabase/functions/` | `make test-functions` |
| Script tests (Vitest, `scripts` project) | The Node build and deploy scripts in `scripts/` | `npm run test:unit:scripts` |
| End-to-end tests (Playwright, `e2e/`) | The recruiting flows against a real, isolated Supabase instance, on desktop Chrome and on a mobile viewport (Pixel 5) | `make test-e2e` |
| Post-deploy smoke test (`scripts/smoke-test.mjs`) | Signs in to the deployed app and checks it end to end | run by `.github/workflows/smoke.yml` |

`make test` runs the app and edge function unit tests. Browsers are installed with `make install-playwright-browsers`.

`make test-e2e` starts a dedicated Supabase instance (fresh database on every run, separate from the one used by `make start`) and the app on port 5175, then opens Playwright in UI mode. Use `make test-e2e-mobile` to run the mobile viewport only. The CI runs the same specs against the built app:

```sh
make build && make start-e2e-ci # build the app and launch the CI e2e environment (serving the built app)
# followed by
npx playwright test
```

Unit test files are named `*.test.ts` or `*.test.tsx` and live next to the code they test. End-to-end specs live in the [`e2e/`](./e2e) folder. Testing conventions are described in [`.claude/rules/testing.md`](./.claude/rules/testing.md).

## Deploying

Pushing to `main` deploys automatically once the **Check** workflow is green: the database migrations and edge functions go to Supabase, the built app goes to GitHub Pages, and the **Smoke test** workflow then verifies the deployed app. The **Seed demo data** workflow can be run by hand to fill the hosted project with demo data. See [`deploy.yml`](./.github/workflows/deploy.yml) for the secrets and variables it needs, and the [deployment guide](./doc/src/content/docs/developers/deploy.mdx) for deploying by hand (`make supabase-deploy`, `npm run ghpages:deploy`).

## Upgrading

This project started from the Atomic CRM template and has diverged from it substantially (recruiting resources, a different dashboard, new settings). Pulling in upstream changes is therefore a manual, reviewed process:

- Read the [Upgrade Guide](./doc/src/content/docs/developers/upgrade.mdx) for the manual steps of each major version, for example the switch to Base UI and the runtime `config.js` that came with Atomic CRM v2.0, and the [Getting Updates](./doc/src/content/docs/developers/getting-updates.mdx) chapter.
- Commit your work first, then pull the upstream component updates with the registry command below and resolve the conflicts with our customizations.
- Database changes are made in `supabase/schemas/` and turned into migrations, see [Migrations](./doc/src/content/docs/developers/migrations.mdx).

## Shadcn Registry

Atomic CRM components are published as a [shadcn registry](https://marmelab.com/atomic-crm/r/atomic-crm.json). This registry can't be used to bootstrap a new CRM app (use [Installation](#installation) for that), but it's a convenient way to keep the components of your CRM in sync with upstream.

### For Users: Getting Updates

Periodically run the following command to pull in the latest component updates. Beware that it overwrites every shared file that changed upstream, including files we customized for recruiting (for example the dashboard and the settings page), so review the diff and restore our versions where needed:

```sh
npx shadcn add https://marmelab.com/atomic-crm/r/atomic-crm.json -o -y
```

- `-o` overwrites the files that changed upstream
- `-y` skips the confirmation prompt (prefer this over piping `yes |` into the command)

Commit your work before running this command so you can review the diff and resolve any conflict with your own customizations. See the [Getting Updates](https://marmelab.com/atomic-crm/doc/developers/getting-updates/) chapter of the documentation for details.

### For Contributors: How The Registry Is Built

The registry file is kept up to date automatically:

- The `registry.json` file is automatically generated by the `scripts/generate-registry.mjs` script as a pre-commit hook (`make registry-gen`).
- The `https://marmelab.com/atomic-crm/r/atomic-crm.json` file is automatically built and published by the CI/CD pipeline (`make registry-build`, `make registry-deploy`).

> [!WARNING]  
> If the `registry.json` misses some changes you made, you MUST update the `scripts/generate-registry.mjs` to include those changes.

## License

This project is licensed under the MIT License, courtesy of [Marmelab](https://marmelab.com). See the [LICENSE.md](./LICENSE.md) file for details.
