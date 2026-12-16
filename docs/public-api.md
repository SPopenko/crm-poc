# Public read-only API: open vacancies

Lets a unit website list open vacancies and send candidates to the hosted
application form. There is no write endpoint: the function serves `GET` only
and only selects.

## Request

```
GET <supabase url>/functions/v1/public_vacancies[?unit=<unit id>]
x-api-key: vk_...        (or: Authorization: Bearer vk_...)
```

- `unit` (optional): only the vacancies of that unit.
- A missing, unknown or revoked key returns `401`. A malformed `unit` returns `400`. Any method other than `GET` returns `405`.

## Response `200`

Only vacancies that are **Active** and marked **Public** are returned; filled
and cancelled vacancies never are. Newest first, at most 500.

```json
{
  "data": [
    {
      "id": 7,
      "title": "Logistics coordinator",
      "unit": { "id": 3, "name": "Unit North" },
      "position_code": "LOG-12",
      "who_can_apply": "Ukrainian and foreign citizens",
      "apply_url": "https://spopenko.github.io/crm-poc/#/apply?vacancy=7"
    }
  ],
  "meta": { "total": 1 }
}
```

`apply_url` is the hosted form (story #78). The site may append
`&site=<website>`, `&utm_source=<channel>` (also `utm_medium`, `utm_campaign`)
and `&lang=uk|en|es|pt`; they are stamped on the candidate record.
The base URL comes from the `APP_URL` function secret, set by the deploy workflow.

## API keys

Keys are stored hashed in `api_keys` (no policy: only the service role reads
it). An administrator creates one in the SQL editor or with an authenticated
RPC call; the key is returned once:

```sql
select public.create_api_key('Unit North website');
```

Revoke by setting `revoked_at`:

```sql
update public.api_keys set revoked_at = now() where name = 'Unit North website';
```
