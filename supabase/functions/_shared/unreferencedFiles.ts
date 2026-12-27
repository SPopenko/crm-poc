import { sql } from "https://esm.sh/kysely@0.27.2";
import { db } from "./db.ts";

export const ATTACHMENTS_BUCKET =
  Deno.env.get("VITE_ATTACHMENTS_BUCKET") || "attachments";

// Returns the files that no row uses anymore, among the given ones.
//
// A file counts as used when its number (`0.8262106278726917` for
// `0.8262106278726917.pdf`) appears anywhere in one of the columns listed in
// `refs`. We search for the number only, because the extension may be
// URL-encoded in a stored URL.
//
// Call it after the change is saved, so the edited row is checked with its new
// files: a file it still has is kept.
//
// Every column that can hold uploaded files MUST be listed in `refs`. Otherwise,
// a file used both by a row and by that column gets deleted when the row drops
// it.
export const getUnreferencedNames = async (
  names: string[],
): Promise<string[]> => {
  // The search reads every referencing row: bound the time it may take
  const rows = await db.transaction().execute(async (trx) => {
    await sql`set local statement_timeout = '10s'`.execute(trx);
    const result = await sql<{ name: string }>`
    with candidates as (
      select name, substring(name from '^0\\.[0-9]+') as stem
      from jsonb_array_elements_text(${JSON.stringify(names)}::jsonb) as name
    ),
    refs as (
      select attachments::text as text from public.candidate_notes
      union all select resume::text from public.candidates
      union all select logo::text from public.units
      union all select avatar::text from public.candidates
      union all select avatar::text from public.staff
      union all select config::text from public.configuration
    )
    select c.name
    from candidates c
    where not exists (
      select 1 from refs where strpos(refs.text, c.stem) > 0
    )
  `.execute(trx);
    return result.rows;
  });

  return rows.map((row) => row.name);
};
