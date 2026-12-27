import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { adminSupabase, expect, test } from "./fixtures";

// The API key example of the public API page, run as the SQL editor runs it
const URL_ = process.env.VITE_SUPABASE_URL ?? "http://127.0.0.1:54341";

const documentedSql = () => {
  const page = readFileSync(
    new URL(
      "../doc/src/content/docs/developers/public-api.mdx",
      import.meta.url,
    ),
    "utf8",
  );
  const blocks = [...page.matchAll(/```sql\n([\s\S]*?)```/g)];
  return blocks.find(([, sql]) => sql.includes("create_api_key"))![1];
};

const runAsPostgres = (sql: string) => {
  // The local database listens on the port after the API's
  const port = Number(new URL(URL_).port) + 1;
  return execFileSync(
    "psql",
    [
      `postgresql://postgres:postgres@127.0.0.1:${port}/postgres`,
      "-XAtq",
      "-v",
      "ON_ERROR_STOP=1",
      "-c",
      sql,
    ],
    { encoding: "utf8" },
  ).trim();
};

test.describe("public vacancies API", () => {
  test("accepts a key created as documented", async ({
    isMobile,
    createStaff,
    createUnit,
  }) => {
    test.skip(isMobile, "The API does not depend on the screen size");
    const staff = await createStaff({
      first_name: "Jane",
      last_name: "Roe",
      email: "jane@roe.com",
      password: "password",
      administrator: true,
    });
    const unit = await createUnit({ name: "Unit North", staffId: staff.id });
    const { data: pipeline } = await adminSupabase
      .from("pipelines")
      .select("id")
      .limit(1)
      .single();
    const { error } = await adminSupabase.from("vacancies").insert({
      title: "Systems technician",
      unit_id: unit.id,
      pipeline_id: pipeline!.id,
      is_public: true,
    });
    expect(error).toBeNull();

    const key = runAsPostgres(documentedSql());
    const response = await fetch(`${URL_}/functions/v1/public_vacancies`, {
      headers: { "x-api-key": key },
    });

    expect(response.status).toBe(200);
    const { data } = await response.json();
    expect(data[0].apply_url).toMatch(
      /^https?:\/\/[^/]+.*\/#\/apply\?vacancy=/,
    );
  });
});
