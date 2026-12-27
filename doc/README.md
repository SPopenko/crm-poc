# Documentation site

User and developer documentation of the Recruiting CRM, built with [Astro Starlight](https://starlight.astro.build/). Pages are in `src/content/docs/`, screenshots in `src/content/images/`.

| Command (from the repository root) | Action                      |
| ---------------------------------- | --------------------------- |
| `make doc-install`                 | Install dependencies        |
| `make doc`                         | Start the local dev server  |
| `make doc-build`                   | Build the site to `doc/dist` |

The site is published with the app on every deployment, at <https://spopenko.github.io/crm-poc/doc/>. `base` in `astro.config.mjs` (`/crm-poc/doc/`) must match that address: change it in a copy deployed elsewhere.

Screenshots show the demo build (`make start-demo`), which uses generated data.
