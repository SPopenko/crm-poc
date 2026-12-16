# Recruiting CRM

A recruiting CRM and applicant tracking system (ATS). It is built on the open-source [Atomic CRM](https://marmelab.com/atomic-crm) template (React, shadcn-admin-kit, Supabase) and turns its contacts, companies and notes into a recruiter's daily tool: units, vacancies, one recruitment pipeline, candidates, submissions and recommendation letters.

This is a proof of concept. It focuses on business behaviour; security hardening and performance tuning are out of scope.

## What it does

- 📊 **Recruiter dashboard**: open vacancies with candidates per stage, recent recommendations, upcoming interviews, tasks and latest activity, with a *Mine / Everyone* switch.
- 🏢 **Units**: a card grid of units with their contact points, vacancies and submissions.
- 💼 **Vacancies**: created by hand or uploaded as CSV, with Active, Filled and Cancelled states and a closure reason. Any recruiter can take an unassigned vacancy; closing it as Filled can decline the remaining candidates.
- 🗂️ **One recruitment pipeline**: a board on each vacancy (Applied, Screening call, Documents check, Tests, Interview, Recommended, Declined), edited by the administrator in Settings. The dialog that opens depends on the stage kind: schedule an interview, recommend with a letter, decline with a reason.
- 📖 **Application panel**: stage history, interviews, letter and notes for each candidate in a vacancy.
- 🧑‍💼 **Candidates**: a permanent ID (`UA-` or `FN-` format), activity timeline, tasks, quick actions, filters and bulk add to a vacancy, possible-duplicate flag and merge (the merged ID stays searchable), CSV import and export.
- 📝 **Public application form** in Ukrainian, English, Spanish and Portuguese, plus a read-only public API with open vacancies and their form URLs (see [`docs/public-api.md`](./docs/public-api.md)).
- 📤 **Submissions**: every candidate sent to a unit for interview, listed globally and per unit.
- 📜 **Recommendation letter**: generated from a template in Settings and printed or saved as PDF from the browser.
- 🛠️ **Settings**: pipeline stages, decline reasons, candidate statuses and sources, unit types, vacancy closure reasons, task types, tags, letter template. Administrators also manage users and import JSON.
- 🌍 **Languages**: the interface is in English and Ukrainian.
- 🔌 **From the Atomic CRM template**: notes with attachments, global search (Ctrl K), user management, inbound email capture, an MCP server and a REST API.

The design lives in [`docs/design/`](./docs/design/README.md) (the v1.1 page of the design canvas is the primary source) and the implementation backlog in [`docs/backlog/`](./docs/backlog/README.md). The first version is kept as history in [`docs/v1/`](./docs/v1/README.md).

### Core concepts

| Concept | What it is |
|---|---|
| Candidate | A person who applies, with a permanent ID |
| Unit | An organisation unit with open vacancies and contact points |
| Vacancy | A position of a unit; one recruiter takes it and works it |
| Application | One candidate in one vacancy: the board card |
| Submission | The first time an application reaches the interview stage |
| Recommendation | The Recommended stage, with its letter |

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

To fill the local stack with demo data (vacancies, candidates, units, applications, recruiters), run:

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

- Product design and business rules (v1.1): [`docs/design/`](./docs/design/README.md), with the implementation backlog in [`docs/backlog/`](./docs/backlog/README.md).
- User and developer documentation inherited from Atomic CRM (settings, import, global search, user management, deployment, customizing, migrations...): [`doc/`](./doc/), or online at [https://marmelab.com/atomic-crm/doc/](https://marmelab.com/atomic-crm/doc/). Pages about deals and the original sales workflow describe the template, not this product.

## Testing

The project has four layers of automated tests, all part of the CI (`.github/workflows/check.yml`) except the smoke test, which runs after each deploy.

| Layer | What it covers | Command |
|---|---|---|
| Unit and component tests (Vitest, `app` project) | React components and business logic (pipeline board, application panel, stage dialogs, dashboard metrics, settings, search, FakeRest data provider...), run in a real headless Chromium | `make test-app` (or `npm run test:unit:app`) |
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
