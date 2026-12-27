// RLS-scoped SQL execution for the MCP tools.
//
// Replaces @supabase/server's withPostgresClient, which runs every query as
// `begin; set_config(claims); set local role; <sql>; commit` and offers no way
// to extend that prelude. The connection string is Supabase's SUPABASE_DB_URL,
// i.e. the `postgres` role (BYPASSRLS). The pool built on it therefore logs in
// as `mcp_authenticator` instead (see mcpLogin.ts), a role that can only become
// `authenticated`: no statement can raise its own rights.
//
import { ALLOWED_FUNCTIONS } from "./allowedFunctions.ts";

// This module has no npm: imports on purpose: it only needs the `query` and
// `release` shape of a pg client, so the unit tests drive it with a stub.

export interface SqlQueryResult {
  rows: unknown[];
}

export interface SqlQueryConfig {
  text: string;
  values?: unknown[];
  queryMode: "extended";
}

export interface SqlClient {
  query(
    textOrConfig: string | SqlQueryConfig,
    params?: unknown[],
  ): Promise<SqlQueryResult>;
  release(destroy?: boolean): void;
}

export interface SqlPool {
  connect(): Promise<SqlClient>;
}

// Names in a statement that only the catalog can judge.
export interface SqlReferences {
  // Names written before a dot: schemas among them must be allowed ones.
  qualifiers: string[];
  // Names written after a dot, which Postgres may run as functions.
  members: string[];
  // Tables the statement modifies: they must belong to `public`.
  targets: string[];
}

export interface QueryOptions {
  // Runs the statement in a READ ONLY transaction: Postgres then refuses any
  // write, including those hidden inside a volatile function called from a
  // SELECT (merge_candidates, pg_net's request queue...).
  readOnly?: boolean;
  // For model-written SQL: keep at most MAX_ROWS rows and MAX_RESULT_BYTES of
  // them. A read is fetched through a cursor, so the rest is never loaded.
  limitResult?: boolean;
  // Checked against the catalog, in the same transaction, before the statement.
  references?: SqlReferences;
  // For a write that returns rows: where its main INSERT, UPDATE or DELETE
  // starts, so that the rows can be bounded inside the database.
  returningFrom?: number;
}

export interface RlsPostgres {
  query(
    text: string,
    params?: unknown[],
    options?: QueryOptions,
  ): Promise<unknown[]>;
}

// Only role the MCP endpoint ever assumes. withSupabase({ auth: "user" })
// already guarantees a user token; refusing anything else here means a
// surprising claim can never widen the role instead of silently narrowing it.
const ALLOWED_ROLE = "authenticated";

// Same budget as the `authenticated` role gets through PostgREST. That role
// setting does not apply here: statement_timeout from a role's config is read
// at login, and this connection logs in as `postgres`, not as `authenticated`.
export const STATEMENT_TIMEOUT = "8s";

// Only `public` (pg_catalog stays implicit). `extensions` and `net` hold the
// http functions that let a query make the database issue HTTP requests;
// keeping them off the search_path means an unqualified `http_get(...)` does
// not resolve, whatever the SQL validator did or did not catch. Functions in
// `public` carry their own `SET search_path`, so they are unaffected.
export const SEARCH_PATH = "public";

// A statement waiting on another transaction's lock gives up sooner.
export const LOCK_TIMEOUT = "2s";

// Time for the whole call of a query read in batches.
const DEADLINE_MS = 8000;

// Schemas a statement may name. `extensions` (http) and `net` (pg_net) can make
// the database issue HTTP requests, and other platform schemas are not the CRM.
export const ALLOWED_SCHEMAS = [
  "public",
  "pg_catalog",
  "auth",
  "information_schema",
];
// A name after a dot that matches one of their columns is read as that column.
const COLUMN_SCHEMAS = ["public", "information_schema", "pg_catalog"];

export const MAX_ROWS = 1000;
export const MAX_RESULT_BYTES = 500_000;
const FETCH_SIZE = 50;
const ROW_TOO_LARGE = "MCP_ROW_TOO_LARGE";

const PERMISSION_DENIED = "42501";

function resolveRole(claims: Record<string, unknown>): string {
  const requested = claims.role;
  if (requested !== ALLOWED_ROLE) {
    throw new Error(
      `Unsupported role ${JSON.stringify(requested)}: the MCP server only runs queries as "${ALLOWED_ROLE}".`,
    );
  }
  return requested;
}

// The rows that fit the limits, and whether any had to be left out.
function takeWithinLimits(rows: unknown[], kept: unknown[], bytes: number) {
  for (const row of rows) {
    bytes += JSON.stringify(row)?.length ?? 0;
    if (kept.length >= MAX_ROWS || bytes > MAX_RESULT_BYTES) {
      return { bytes, truncated: true };
    }
    kept.push(row);
  }
  return { bytes, truncated: false };
}

function markTruncated(rows: unknown[]): unknown[] {
  return [
    ...rows,
    {
      truncated: `Only the first ${rows.length} rows are shown. Narrow the query or select fewer columns.`,
    },
  ];
}

// Keeps a row larger than the whole result budget in the database: the cast
// fails, naming the reason, before the row is sent.
function boundedRows(source: string): string {
  return `select * from ${source} as mcp_r where case when pg_catalog.octet_length(row(mcp_r.*)::text) <= ${MAX_RESULT_BYTES} then true else ('${ROW_TOO_LARGE} ' || pg_catalog.octet_length(row(mcp_r.*)::text))::boolean end`;
}

// The write becomes the last CTE, so that the database returns a bounded number
// of bounded rows. It still applies to every row it matches.
function boundedWrite(sql: string, mainAt: number): string {
  const ctes = sql.slice(0, mainAt).trimEnd();
  const main = `mcp_write as (${sql.slice(mainAt)}\n)`;
  const head = ctes ? `${ctes}, ${main}` : `with ${main}`;
  return `${head} ${boundedRows("mcp_write")} limit ${MAX_ROWS + 1}`;
}

async function fetchLimited(
  client: SqlClient,
  text: string,
): Promise<unknown[]> {
  const deadline = Date.now() + DEADLINE_MS;
  // The extended protocol keeps this a single statement.
  await client.query({
    text: `declare mcp_result no scroll cursor for ${boundedRows(`(${text}\n)`)}`,
    queryMode: "extended",
  });
  const kept: unknown[] = [];
  let bytes = 0;
  for (;;) {
    const left = deadline - Date.now();
    if (left <= 0) throw new Error("The query took too long.");
    // The timeout restarts with each statement: give it what is left.
    await client.query(`set local statement_timeout = ${Math.ceil(left)}`);
    const { rows } = await client.query(`fetch ${FETCH_SIZE} from mcp_result`);
    const taken = takeWithinLimits(rows, kept, bytes);
    if (taken.truncated) return markTruncated(kept);
    if (rows.length < FETCH_SIZE) return kept;
    bytes = taken.bytes;
  }
}

async function checkReferences(
  client: SqlClient,
  { qualifiers, members, targets }: SqlReferences,
): Promise<void> {
  if (!qualifiers.length && !members.length && !targets.length) return;
  const { rows } = await client.query(
    `select
       (select nspname from pg_catalog.pg_namespace
         where nspname = any($1::text[]) and nspname <> all($4::text[])
         limit 1) as schema,
       (select p.proname from pg_catalog.pg_proc p
         where p.proname = any($2::text[])
           and p.pronargs >= 1 and p.pronargs - p.pronargdefaults <= 1
           and p.proname <> all($5::text[])
           and not exists (
             select 1 from pg_catalog.pg_attribute a
               join pg_catalog.pg_class c on c.oid = a.attrelid
               join pg_catalog.pg_namespace n on n.oid = c.relnamespace
             where a.attname = p.proname and not a.attisdropped
               and n.nspname = any($6::text[]))
         limit 1) as function,
       (select t.name from pg_catalog.unnest($3::text[]) as t(name)
         where not exists (
           select 1 from pg_catalog.pg_class c
             join pg_catalog.pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relname = t.name
             and c.relkind in ('r', 'p', 'v'))
         limit 1) as target`,
    [
      qualifiers,
      members,
      targets,
      ALLOWED_SCHEMAS,
      [...ALLOWED_FUNCTIONS],
      COLUMN_SCHEMAS,
    ],
  );
  const found = (rows[0] ?? {}) as {
    schema?: string | null;
    function?: string | null;
    target?: string | null;
  };
  if (found.schema) {
    throw new Error(
      `Reference to "${found.schema}" is not allowed: only objects from the ${ALLOWED_SCHEMAS.join(", ")} schemas can be used.`,
    );
  }
  if (found.function) {
    throw new Error(
      `"${found.function}" after a dot would call a function that is not allowed. If it is an alias, rename it.`,
    );
  }
  if (found.target) {
    throw new Error(`"${found.target}" is not a table of the CRM.`);
  }
}

async function execute(
  client: SqlClient,
  text: string,
  params: unknown[] | undefined,
  options: QueryOptions,
): Promise<unknown[]> {
  if (options.limitResult && options.readOnly) {
    return fetchLimited(client, text);
  }
  // The extended query protocol runs the text as a single statement.
  const { rows } = await client.query({
    text:
      options.returningFrom === undefined
        ? text
        : boundedWrite(text, options.returningFrom),
    values: params,
    queryMode: "extended",
  });
  if (!options.limitResult) return rows;
  const kept: unknown[] = [];
  return takeWithinLimits(rows, kept, 0).truncated ? markTruncated(kept) : kept;
}

async function runInTransaction(
  client: SqlClient,
  claims: Record<string, unknown>,
  role: string,
  text: string,
  params: unknown[] | undefined,
  options: QueryOptions,
): Promise<unknown[]> {
  await client.query("begin");
  await client.query(`select set_config('request.jwt.claims', $1, true)`, [
    JSON.stringify(claims),
  ]);
  await client.query(`set local role "${role}"`);
  await client.query(`set local search_path = ${SEARCH_PATH}`);
  // The SQL checks read plain string literals the standard way.
  await client.query("set local standard_conforming_strings = on");
  await client.query(`set local statement_timeout = '${STATEMENT_TIMEOUT}'`);
  await client.query(`set local lock_timeout = '${LOCK_TIMEOUT}'`);
  if (options.readOnly) {
    await client.query("set transaction read only");
  }
  if (options.references) {
    await checkReferences(client, options.references);
  }
  const rows = await execute(client, text, params, options);
  await client.query("commit");
  return rows;
}

export function createRlsPostgres(
  pool: SqlPool,
  claims: Record<string, unknown>,
): RlsPostgres {
  const role = resolveRole(claims);
  return {
    async query(text, params, options = {}) {
      const client = await pool.connect();
      let poisoned = false;
      try {
        return await runInTransaction(
          client,
          claims,
          role,
          text,
          params,
          options,
        );
      } catch (error) {
        try {
          await client.query("rollback");
        } catch {
          // The connection is in an unknown state: drop it from the pool.
          poisoned = true;
        }
        if (error instanceof Error && error.message.includes(ROW_TOO_LARGE)) {
          error.message =
            "A result row is larger than the result limit. Select fewer or shorter columns.";
        }
        if (
          error instanceof Error &&
          (error as { code?: string }).code === PERMISSION_DENIED
        ) {
          error.message += ` (queries run as the caller's role '${role}'; grant that role the table privileges it needs, e.g. "grant select on <table> to ${role}")`;
        }
        throw error;
      } finally {
        if (!poisoned) {
          // The pool is shared by every caller and logs in as `postgres`:
          // drop whatever session state the statement may have left behind
          // (session-level advisory locks, LISTEN, temp objects...) so nothing
          // carries over to the next request.
          try {
            await client.query("discard all");
          } catch {
            poisoned = true;
          }
        }
        client.release(poisoned);
      }
    },
  };
}
