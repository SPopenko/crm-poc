// @vitest-environment node
import { describe, it, expect } from "vitest";
import {
  prepareRead,
  prepareWrite,
  validateReadOnly,
  validateWrite,
} from "./validateSql";

describe("validateReadOnly", () => {
  it.each([
    ["simple SELECT", "SELECT * FROM candidates"],
    [
      "SELECT with WHERE",
      "SELECT id, first_name FROM candidates WHERE first_seen > NOW() - INTERVAL '30 days'",
    ],
    [
      "SELECT with JOIN",
      "SELECT c.first_name, s.last_name FROM candidates c JOIN staff s ON c.staff_id = s.id",
    ],
    [
      "SELECT with subquery",
      "SELECT * FROM candidates WHERE staff_id IN (SELECT id FROM staff WHERE administrator)",
    ],
    [
      "read-only CTE",
      "WITH recent AS (SELECT * FROM candidates WHERE first_seen > NOW() - INTERVAL '7 days') SELECT * FROM recent",
    ],
    [
      "aggregate query",
      "SELECT COUNT(*) as total, type FROM tasks GROUP BY type",
    ],
    [
      "window function",
      "SELECT id, row_number() OVER (PARTITION BY staff_id ORDER BY first_seen) FROM candidates",
    ],
    ["DISTINCT ON a column", "SELECT DISTINCT ON (staff_id) * FROM candidates"],
    [
      "DELETE in string literal",
      "SELECT * FROM candidates WHERE status = 'DELETE'",
    ],
    [
      "DROP in string literal",
      "SELECT * FROM logs WHERE message = 'DROP TABLE failed'",
    ],
    [
      "UPDATE in string literal",
      "SELECT * FROM candidates WHERE background = 'Please UPDATE your info'",
    ],
    [
      "DROP in block comment",
      "SELECT /* DROP TABLE candidates */ * FROM candidates",
    ],
    [
      "DROP in line comment",
      "SELECT * FROM candidates -- DROP TABLE candidates",
    ],
    ["auth schema function", "SELECT * FROM tasks WHERE staff_id = auth.uid()"],
    ["pg_catalog schema function", "SELECT pg_catalog.now()"],
    ["public schema function", "SELECT public.is_admin()"],
    ["public schema table", "SELECT id FROM public.candidates"],
    ["pg_catalog table", "SELECT relname FROM pg_catalog.pg_class"],
    [
      "information_schema view",
      "SELECT table_name FROM information_schema.tables",
    ],
  ])("allows %s", (_label, sql) => {
    expect(validateReadOnly(sql)).toBeNull();
  });

  it.each([
    ["INSERT", "INSERT INTO candidates (first_name) VALUES ('test')"],
    ["UPDATE", "UPDATE candidates SET first_name = 'test'"],
    ["DELETE", "DELETE FROM candidates WHERE id = 1"],
    [
      "writable CTE (DELETE)",
      "WITH d AS (DELETE FROM candidates RETURNING *) SELECT * FROM d",
    ],
    [
      "writable CTE (UPDATE)",
      "WITH u AS (UPDATE candidates SET first_name = 'x' RETURNING *) SELECT * FROM u",
    ],
    [
      "writable CTE (INSERT)",
      "WITH i AS (INSERT INTO candidates (first_name) VALUES ('x') RETURNING *) SELECT * FROM i",
    ],
    ["DROP TABLE", "DROP TABLE candidates"],
    ["CREATE TABLE", "CREATE TABLE evil (id int)"],
    ["ALTER TABLE", "ALTER TABLE candidates ADD COLUMN x int"],
    ["TRUNCATE", "TRUNCATE candidates"],
    ["SET", "SET LOCAL role = 'postgres'"],
    ["DO block", "DO $$ BEGIN END $$"],
    ["multi-statement (SELECT; DROP)", "SELECT 1; DROP TABLE candidates"],
    ["multi-statement (SELECT; SET)", "SELECT 1; SET LOCAL role = 'postgres'"],
    ["multi-statement (two SELECTs)", "SELECT 1; SELECT 2"],
    ["unparseable SQL", "NOT VALID SQL %%%"],
    [
      "set_config in a CTE (claims impersonation)",
      "WITH x AS (SELECT set_config('request.jwt.claims', '{\"sub\":\"other\"}', true)) SELECT * FROM x, candidates",
    ],
    [
      "set_config as a table function",
      "SELECT * FROM set_config('role', 'postgres', true)",
    ],
    [
      "schema-qualified, uppercase set_config",
      "SELECT pg_catalog.SET_CONFIG('role', 'postgres', true)",
    ],
    [
      "set_config in a subquery",
      "SELECT id FROM candidates WHERE first_name = (SELECT set_config('role', 'postgres', true))",
    ],
    [
      "set_config in DISTINCT ON (role escalation)",
      "SELECT DISTINCT ON (set_config('role', 'service_role', false)) 1",
    ],
    [
      "set_config in DISTINCT ON (claims impersonation)",
      "SELECT DISTINCT ON (set_config('request.jwt.claims', '{\"sub\":\"other\"}', true)) 1",
    ],
    [
      "set_config in OVER (PARTITION BY)",
      "SELECT count(*) OVER (PARTITION BY set_config('role', 'service_role', true)) FROM candidates",
    ],
    [
      "set_config in OVER (ORDER BY)",
      "SELECT count(*) OVER (ORDER BY set_config('role', 'service_role', true)) FROM candidates",
    ],
    [
      "http extension as a table function (SSRF)",
      "SELECT * FROM extensions.http_get('http://169.254.169.254/latest/meta-data/')",
    ],
    [
      "http extension in an expression (SSRF)",
      "SELECT extensions.http_get('http://127.0.0.1:54321/')",
    ],
    [
      "http extension POST (SSRF)",
      "SELECT content FROM extensions.http_post('http://127.0.0.1/', 'a', 'text/plain')",
    ],
    ["pg_net function (SSRF)", "SELECT net.http_get('http://127.0.0.1/')"],
    [
      "uppercase schema qualification",
      "SELECT * FROM EXTENSIONS.HTTP_GET('http://127.0.0.1/')",
    ],
    [
      "query_to_xml executing SQL from a string (SSRF)",
      "SELECT query_to_xml('select net.http_get(''http://127.0.0.1/'')', false, true, '')",
    ],
    [
      "table_to_xml reading a blocked schema by name",
      "SELECT table_to_xml('net._http_response'::regclass, true, false, '')",
    ],
    [
      "schema_to_xml dumping a blocked schema",
      "SELECT schema_to_xml('net', true, false, '')",
    ],
    [
      "quoted, schema-qualified query_to_xmlschema",
      "SELECT pg_catalog.\"QUERY_TO_XMLSCHEMA\"('select 1', false, true, '')",
    ],
  ])("rejects %s", (_label, sql) => {
    expect(validateReadOnly(sql)).not.toBeNull();
  });

  it.each([
    ["a table", "SELECT content FROM net._http_response", "net"],
    ["a joined table", "SELECT 1 FROM candidates c JOIN net.r ON true", "net"],
    ["a table in a CTE", "WITH r AS (SELECT 1 FROM net.r) SELECT 1", "net"],
    ["a type in a cast", "SELECT 'x'::extensions.citext", "extensions"],
    ["a quoted schema", 'SELECT 1 FROM "net".r', "net"],
    ["an unquoted schema in capitals", "SELECT 1 FROM NET.r", "net"],
  ])("hands the schema of %s to the catalog check", (_label, sql, schema) => {
    expect(prepareRead(sql)).toMatchObject({
      references: { qualifiers: expect.arrayContaining([schema]) },
    });
  });
});

describe("validateWrite", () => {
  it.each([
    [
      "INSERT",
      "INSERT INTO candidates (first_name, last_name) VALUES ('John', 'Doe')",
    ],
    ["UPDATE", "UPDATE candidates SET first_name = 'test' WHERE id = 1"],
    ["DELETE", "DELETE FROM candidates WHERE id = 1"],
    [
      "INSERT with RETURNING",
      "INSERT INTO candidates (first_name) VALUES ('test') RETURNING id",
    ],
    [
      "UPDATE with subquery",
      "UPDATE candidates SET staff_id = (SELECT id FROM staff WHERE last_name = 'Doe') WHERE id = 1",
    ],
    [
      "writable CTE with INSERT",
      "WITH d AS (DELETE FROM old_candidates RETURNING *) INSERT INTO archive SELECT * FROM d",
    ],
    [
      "UPDATE scoped to the caller",
      "UPDATE tasks SET done_date = now() WHERE id = 1 AND staff_id = auth.uid()",
    ],
    [
      "INSERT into a public-qualified table",
      "INSERT INTO public.tasks (text) VALUES ('x')",
    ],
  ])("allows %s", (_label, sql) => {
    expect(validateWrite(sql)).toBeNull();
  });

  it.each([
    ["standalone SELECT", "SELECT * FROM candidates"],
    ["DROP TABLE", "DROP TABLE candidates"],
    ["CREATE TABLE", "CREATE TABLE evil (id int)"],
    ["TRUNCATE", "TRUNCATE candidates"],
    ["SET", "SET LOCAL role = 'postgres'"],
    [
      "multi-statement (DELETE; DROP)",
      "DELETE FROM candidates; DROP TABLE candidates",
    ],
    [
      "multi-statement (DELETE; SET)",
      "DELETE FROM candidates; SET LOCAL role = 'postgres'",
    ],
    ["unparseable SQL", "NOT VALID SQL %%%"],
    [
      "set_config in an upsert (admin impersonation)",
      "INSERT INTO configuration (id, config) VALUES (1, to_jsonb(set_config('request.jwt.claims', '{\"sub\":\"admin-id\"}', true))) ON CONFLICT (id) DO UPDATE SET config = '{}' RETURNING id",
    ],
    [
      "set_config in an UPDATE",
      "UPDATE tasks SET text = set_config('role', 'postgres', true) WHERE id = 1",
    ],
    [
      "set_config in the DISTINCT ON of an INSERT ... SELECT",
      "INSERT INTO candidates (first_name) SELECT DISTINCT ON (set_config('role', 'service_role', true)) 'x'",
    ],
    [
      "http extension in an UPDATE (SSRF)",
      "UPDATE tasks SET text = (SELECT content FROM extensions.http_get('http://127.0.0.1/')) WHERE id = 1",
    ],
    [
      "pg_net in an INSERT ... SELECT (SSRF)",
      "INSERT INTO tasks (text) SELECT net.http_get('http://127.0.0.1/')::text",
    ],
    [
      "direct INSERT into the pg_net request queue (SSRF)",
      "INSERT INTO net.http_request_queue (method, url, headers, timeout_milliseconds) VALUES ('GET', 'http://169.254.169.254/latest/meta-data/', '{}', 5000)",
    ],
    [
      "writable CTE into the pg_net request queue (SSRF)",
      "WITH q AS (INSERT INTO net.http_request_queue (method, url, headers, timeout_milliseconds) VALUES ('GET', 'http://127.0.0.1/', '{}', 5000) RETURNING id) INSERT INTO tasks (text) SELECT id::text FROM q",
    ],
    [
      "UPDATE on a pg_net table",
      "UPDATE net.http_request_queue SET url = 'http://127.0.0.1/' WHERE id = 1",
    ],
    ["DELETE on a pg_net table", "DELETE FROM net._http_response WHERE id = 1"],
    [
      "query_to_xml enqueueing a pg_net request from an INSERT (SSRF)",
      "INSERT INTO tasks (text) SELECT query_to_xml('select net.http_get(''http://127.0.0.1/'')', false, true, '')::text",
    ],
  ])("rejects %s", (_label, sql) => {
    expect(validateWrite(sql)).not.toBeNull();
  });
});

describe("checks that do not rely on the parser (FS-F2, BS-F1, BS-F2)", () => {
  it.each([
    ["a function outside the list", "SELECT ts_stat('SELECT 1')"],
    ["a quoted function name", "SELECT \"ts_stat\"('SELECT 1')"],
    [
      "a qualified name behind a comment",
      "SELECT pg_catalog./* a */ts_rewrite('a'::tsquery, 'SELECT 1')",
    ],
    ["a generator", "SELECT generate_series(1, 10)"],
    ["a sleep", "SELECT pg_sleep(1)"],
    ["a quote inside a comment", "SELECT 1 /* ' */, pg_sleep(1) --'"],
    ["an escape string", "SELECT E'\\'' , 1"],
    ["a Unicode-escaped name", 'SELECT U&"\\0061"()'],
    ["dollar quoting", "SELECT $$a$$"],
    ["a number glued to a word", "SELECT 1from candidates"],
    ["an unterminated comment", "SELECT 1 /* a"],
  ])("refuses %s", (_label, sql) => {
    expect(validateReadOnly(sql)).not.toBeNull();
  });

  it.each([
    ["comments", "SELECT /* it's /* nested */ */ 1 -- ts_stat("],
    ["a function name inside a string", "SELECT 'ts_stat(' AS note"],
    [
      "aggregates, casts and keywords before parentheses",
      "SELECT COUNT(*) FILTER (WHERE id IN (1, 2)), CAST(AVG(id) AS numeric(10, 2)) FROM candidates WHERE EXISTS (SELECT 1)",
    ],
  ])("accepts %s", (_label, sql) => {
    expect(validateReadOnly(sql)).toBeNull();
  });

  it("accepts an insert with a column list", () => {
    expect(
      validateWrite(
        "INSERT INTO public.candidates (first_name) VALUES (lower('A'))",
      ),
    ).toBeNull();
  });
});

describe("names after a dot (scan F2)", () => {
  it.each([
    ["on an alias", "SELECT q.pg_sleep FROM lower('a') AS q"],
    ["on an expression", "SELECT (lower('a')).pg_sleep"],
    ["quoted, after a comment", 'SELECT q /* a */ . "pg_sleep" FROM q'],
  ])("hands a name %s to the catalog check", (_label, sql) => {
    expect(prepareRead(sql)).toMatchObject({
      references: { members: expect.arrayContaining(["pg_sleep"]) },
    });
  });
});

describe("whitespace and nesting (scan F4, F6)", () => {
  it("reads a non-breaking space as part of a name, as Postgres does", () => {
    const sql =
      "SELECT 1 FROM candidates AS x\u00a0ORDER\u00a0BY\u00a0id, net.r";

    expect(prepareRead(sql)).toMatchObject({
      references: { qualifiers: ["net"] },
    });
  });

  it("answers deeply nested calls at once", () => {
    const sql = `SELECT ${"substring(".repeat(400)}'a'${")".repeat(400)}`;

    expect(validateReadOnly(sql)).toBeNull();
  });
});

describe("tables a write may change (scan F41)", () => {
  it.each([
    ["an update", "UPDATE pg_settings SET setting = '1'", ["pg_settings"]],
    ["a CTE", "WITH a AS (DELETE FROM x) UPDATE y SET b = 1", ["x", "y"]],
    [
      "an upsert",
      "INSERT INTO t (a) VALUES (1) ON CONFLICT (a) DO UPDATE SET a = 2",
      ["t"],
    ],
  ])(
    "hands every target of %s to the catalog check",
    (_label, sql, targets) => {
      expect(prepareWrite(sql)).toMatchObject({ references: { targets } });
    },
  );

  it.each([
    ["a SELECT after the CTEs", "WITH d AS (DELETE FROM tasks) SELECT 1"],
    ["another schema", "UPDATE auth.users SET email = 'a'"],
    ["SELECT INTO", "WITH a AS (SELECT 1) SELECT 1 INTO x"],
  ])("refuses %s", (_label, sql) => {
    expect(validateWrite(sql)).not.toBeNull();
  });
});

describe("values that could grow without bound (scan F10)", () => {
  const nested = (depth: number) =>
    `SELECT ${"replace(".repeat(depth)}'a'${", 'a', 'aa')".repeat(depth)}`;

  it("allows a few replacements by short texts", () => {
    expect(validateReadOnly(nested(4))).toBeNull();
    expect(
      validateReadOnly(
        "SELECT string_agg(name, ', ' ORDER BY name) FROM units",
      ),
    ).toBeNull();
  });

  it.each([
    ["many nested replacements", nested(5)],
    ["a long replacement", `SELECT replace('a', 'a', '${"a".repeat(17)}')`],
    ["a computed replacement", "SELECT replace(a, 'a', a) FROM t"],
    ["a computed separator", "SELECT string_agg(a, a) FROM t"],
    ["a very long concat", `SELECT concat(${Array(21).fill("a").join(", ")})`],
  ])("refuses %s", (_label, sql) => {
    expect(validateReadOnly(sql)).not.toBeNull();
  });
});
