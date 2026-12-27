import { createClient } from "@supabase/supabase-js";
import { expect, test } from "./fixtures";

// The assistant connection writes with the rights of the signed-in user: an
// administrator's assistant can do what an administrator can, a recruiter's
// only what that recruiter can.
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

async function callTool(token: string, name: string, args: object) {
  const response = await fetch(`${URL_}/functions/v1/mcp`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name, arguments: args },
    }),
  });
  const body = await response.text();
  const message = JSON.parse(body.match(/^data: (.*)$/m)?.[1] ?? body);
  const texts: string[] = message.result.content.map(
    (item: { text: string }) => item.text,
  );
  return {
    failed: Boolean(message.result.isError),
    text: texts.join("\n"),
    last: texts[texts.length - 1],
  };
}

// How many rows a write touched: the access rules hide the others silently
async function changed(token: string, sql: string) {
  const result = await callTool(token, "mutate", {
    sql: `${sql} RETURNING id`,
  });
  return result.failed ? 0 : (JSON.parse(result.last) as unknown[]).length;
}

test.describe("assistant permissions", () => {
  test("follow the role of the user it runs for", async ({
    isMobile,
    createStaff,
    createCandidate,
    createUnit,
  }) => {
    test.skip(isMobile, "Access rules do not depend on the screen size");
    const account = { password: "password" };
    await createStaff({
      ...account,
      first_name: "Ada",
      last_name: "Admin",
      email: "ada@crm.test",
      administrator: true,
    });
    const owner = await createStaff({
      ...account,
      first_name: "Olena",
      last_name: "Owner",
      email: "olena@crm.test",
    });
    await createStaff({
      ...account,
      first_name: "Rita",
      last_name: "Recruiter",
      email: "rita@crm.test",
    });
    const unit = await createUnit({ name: "Unit A", staffId: owner.id });
    const candidate = await createCandidate({
      first_name: "Ricky",
      last_name: "Rice",
      staff_id: owner.id,
    });
    const admin = await signIn("ada@crm.test", "password");
    const recruiter = await signIn("rita@crm.test", "password");
    const ownerToken = await signIn("olena@crm.test", "password");

    expect(
      await changed(
        ownerToken,
        `INSERT INTO vacancies (title, unit_id, staff_id, pipeline_id) SELECT 'Driver', ${unit.id}, ${owner.id}, id FROM pipelines LIMIT 1`,
      ),
    ).toBe(1);
    expect(
      await changed(
        ownerToken,
        `INSERT INTO tasks (candidate_id, text, type) VALUES (${candidate.id}, 'Call', 'call')`,
      ),
    ).toBe(1);

    // A recruiter changes nothing that belongs to others or to administrators
    const forbidden = [
      "UPDATE vacancies SET title = 'Taken'",
      "DELETE FROM vacancies",
      "UPDATE tasks SET text = 'Taken'",
      "DELETE FROM tasks",
      "DELETE FROM candidates",
      "DELETE FROM units",
      "UPDATE staff SET administrator = true",
      "INSERT INTO pipelines (name) VALUES ('Mine')",
    ];
    for (const sql of forbidden) {
      expect(await changed(recruiter, sql), sql).toBe(0);
    }
    const admins = await callTool(recruiter, "query", {
      sql: "SELECT first_name FROM staff WHERE administrator",
    });
    expect(JSON.parse(admins.last)).toEqual([{ first_name: "Ada" }]);
    const tasks = await callTool(recruiter, "query", {
      sql: "SELECT id FROM tasks",
    });
    const [{ id: taskId }] = JSON.parse(tasks.last);
    expect(
      (await callTool(recruiter, "complete_task", { id: taskId })).failed,
    ).toBe(true);

    // The same statements work for an administrator
    for (const sql of [
      "UPDATE vacancies SET title = 'Checked'",
      "UPDATE tasks SET text = 'Checked'",
      "DELETE FROM tasks",
      "DELETE FROM vacancies",
      "DELETE FROM candidates",
      "DELETE FROM units",
      "INSERT INTO pipelines (name) VALUES ('Mine')",
    ]) {
      expect(await changed(admin, sql), sql).toBeGreaterThan(0);
    }
  });
});
