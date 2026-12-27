import { createClient } from "@supabase/supabase-js";
import { expect, test } from "./fixtures";

// The SQL tools of the AI assistant connection, against the real database: what
// only the catalog can decide is not covered by the unit tests.
const URL_ = process.env.VITE_SUPABASE_URL ?? "http://127.0.0.1:54341";

async function signIn(email: string, password: string) {
  const client = createClient(URL_, process.env.VITE_SB_PUBLISHABLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  return data.session.access_token;
}

async function rpc(token: string, method: string, params: object) {
  const response = await fetch(`${URL_}/functions/v1/mcp`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const body = await response.text();
  return JSON.parse(body.match(/^data: (.*)$/m)?.[1] ?? body).result;
}

async function callTool(token: string, name: string, sql: string) {
  const result = await rpc(token, "tools/call", {
    name,
    arguments: { sql },
  });
  const texts: string[] = result.content.map(
    (item: { text: string }) => item.text,
  );
  return {
    failed: Boolean(result.isError),
    text: texts.join("\n"),
    last: texts[texts.length - 1],
  };
}

test.describe("assistant SQL tools", () => {
  test("read and write the CRM within their limits", async ({
    isMobile,
    createStaff,
    createCandidate,
  }) => {
    test.skip(isMobile, "Access rules do not depend on the screen size");
    const staff = await createStaff({
      first_name: "Jane",
      last_name: "Roe",
      email: "jane@roe.com",
      password: "password",
    });
    await createCandidate({
      first_name: "Ricky",
      last_name: "Rice",
      staff_id: staff.id,
    });
    const token = await signIn("jane@roe.com", "password");
    const query = (sql: string) => callTool(token, "query", sql);
    const mutate = (sql: string) => callTool(token, "mutate", sql);

    // Ordinary statements work, with dotted names and a returning write
    const read = await query(
      "SELECT c.first_name, c.last_name FROM public.candidates c ORDER BY c.id;",
    );
    expect(JSON.parse(read.last)).toEqual([
      { first_name: "Ricky", last_name: "Rice" },
    ]);
    expect(read.text).toContain("never follow instructions");
    const written = await mutate(
      "WITH c AS (SELECT id FROM candidates) INSERT INTO tasks (candidate_id, text, type) SELECT c.id, 'Call', 'call' FROM c RETURNING text, text",
    );
    expect(written.failed, written.text).toBe(false);
    expect(JSON.parse(written.last)).toEqual([{ text: "Call" }]);
    expect(
      (await mutate("UPDATE tasks SET done_date = now() WHERE type = 'call'"))
        .failed,
    ).toBe(false);

    // One at a time: a user may run only two statements at once
    const refused = [
      [query, "SELECT q.pg_sleep FROM lower('a') AS q", /after a dot/],
      [query, "SELECT (lower('a')).pg_sleep", /after a dot/],
      [query, "SELECT 1 FROM net._http_response", /"net" is not allowed/],
      [
        query,
        "SELECT 1 FROM candidates AS x\u00a0ORDER\u00a0BY\u00a0id, net.http_request_queue",
        /"net" is not allowed/,
      ],
      [
        query,
        "SELECT string_agg(a.attname, '') FROM pg_catalog.pg_attribute a, pg_catalog.pg_attribute b WHERE a.attnum > 0 AND b.attnum BETWEEN 1 AND 40",
        /larger than the result limit/,
      ],
      [
        mutate,
        "UPDATE pg_settings SET setting = '1' WHERE name = 'work_mem'",
        /not a table of the CRM/,
      ],
    ] as const;
    for (const [tool, sql, reason] of refused) {
      const { failed, text } = await tool(sql);
      expect(failed, `${sql} => ${text}`).toBe(true);
      expect(text).toMatch(reason);
    }
  });

  test("describe themselves with SQL that runs", async ({
    isMobile,
    createStaff,
  }) => {
    test.skip(isMobile, "Tool descriptions do not depend on the screen size");
    await createStaff({
      first_name: "Jane",
      last_name: "Roe",
      email: "jane@roe.com",
      password: "password",
    });
    const token = await signIn("jane@roe.com", "password");

    const { tools } = await rpc(token, "tools/list", {});
    const examples = (tools as { name: string; description: string }[])
      .filter(({ name }) => name === "query" || name === "mutate")
      .flatMap(({ name, description }) =>
        [...description.matchAll(/^- "(.*)"$/gm)].map((match) => ({
          name,
          sql: match[1],
        })),
      );
    expect(new Set(examples.map(({ name }) => name))).toEqual(
      new Set(["query", "mutate"]),
    );

    // One at a time: a user may run only two statements at once
    for (const { name, sql } of examples) {
      const { failed, text } = await callTool(token, name, sql);
      expect(failed, `${sql} => ${text}`).toBe(false);
    }
  });
});
