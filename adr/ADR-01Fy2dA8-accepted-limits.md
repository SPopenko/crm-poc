# ADR-01Fy2dA8 — Accepted limits of access and intake rules

- **Date**: 2026-12-27
- **Status**: accepted by the project owner

Each point is a decision, not open work. Revisit it when its condition changes.

| Topic | Decision | Reason | Revisit when |
| --- | --- | --- | --- |
| First account | On a new deployment, the first person who signs up becomes the administrator. | Setup stays one step. Create that account right after deploying. | Deployments are set up by people who cannot do that. |
| Pictures and logos | They may point to outside sites. | Unit icons and picture links keep working without copying files. | Viewers' privacy towards those sites matters. |
| Leaked-password protection | Not enabled. | It needs a paid Supabase plan; the project runs on the free plan or self-hosted. | The project moves to a paid plan. |
| CAPTCHA on the public form | Not added. Hourly limits apply, so a flood can make the form refuse applicants for a while. | No third-party service or keys for now. | The form is flooded. |
| Public form limit lock | The limit check takes one lock shared by all requests. | Without it, parallel requests could pass the overall limit. | The form's traffic makes waiting noticeable. |
| Merging candidates | Recruiters may merge two records that share a document number, phone or email; any other merge needs an administrator. The merge is recorded in the audit log. | Merging duplicates is everyday recruiter work. | Merges get misused. |
| AI assistant | It may change data, with exactly the rights of the signed-in user. | The database applies the same access rules as to the app (`e2e/assistantPermissions.spec.ts`). | The assistant gets actions that the user could not take in the app. |
