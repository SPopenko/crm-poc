import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { createClient } from "@supabase/supabase-js";

import { adminSupabase, expect, test } from "./fixtures";

const API_URL = process.env.VITE_SUPABASE_URL ?? "http://127.0.0.1:54341";
// The local stack puts the database on the port after the API
const DB_URL = `postgresql://postgres:postgres@127.0.0.1:${Number(new URL(API_URL).port) + 1}/postgres`;

const insert = async <T = { id: number }>(
  table: string,
  rows: Record<string, unknown>[],
) => {
  const { data, error } = await adminSupabase.from(table).insert(rows).select();
  if (error) throw new Error(`${table}: ${error.message}`);
  return data as T[];
};

const rowCount = async (table: string) => {
  const { count, error } = await adminSupabase
    .from(table)
    .select("*", { count: "exact", head: true });
  if (error) throw new Error(`${table}: ${error.message}`);
  return count;
};

// Stages are not reset between tests: each one removes the pipeline it made
const created: { vacancyId: number; pipelineId: number }[] = [];

test.afterEach(async () => {
  for (const { vacancyId, pipelineId } of created.splice(0)) {
    await adminSupabase.from("vacancies").delete().eq("id", vacancyId);
    await adminSupabase.from("pipelines").delete().eq("id", pipelineId);
  }
});

/** A public vacancy whose pipeline starts with a stage that is not an entry */
const createVacancy = async (values: Record<string, unknown> = {}) => {
  const [unit] = await insert("units", [{ name: "Acme" }]);
  const [pipeline] = await insert("pipelines", [
    { name: `public form ${crypto.randomUUID()}` },
  ]);
  const stages = await insert(
    "pipeline_stages",
    ["declined", "in_progress", "recommended"].map((kind, position) => ({
      pipeline_id: pipeline.id,
      name: kind,
      kind,
      position,
    })),
  );
  const [vacancy] = await insert("vacancies", [
    {
      title: "Systems technician",
      unit_id: unit.id,
      pipeline_id: pipeline.id,
      is_public: true,
      ...values,
    },
  ]);
  created.push({ vacancyId: vacancy.id, pipelineId: pipeline.id });
  return { id: vacancy.id, entryStageId: stages[1].id };
};

const application = (vacancyId: number) => ({
  vacancy_id: vacancyId,
  full_name: "Olena Shevchenko",
  date_of_birth: "1994-03-12",
  phone: "+380501234567",
  citizenship: "UA",
  document_number: "AB123456",
  consent: true,
  language: "en",
});

const apply = (vacancyId: number) =>
  fetch(`${API_URL}/functions/v1/apply`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(application(vacancyId)),
  });

const expectNothingSaved = async () => {
  for (const table of [
    "candidates",
    "applications",
    "application_stage_changes",
    "apply_throttle",
  ]) {
    expect(await rowCount(table), table).toBe(0);
  }
};

test.describe("the public form in the browser", () => {
  test("marks a refused document number and accepts the correction", async ({
    page,
  }) => {
    const vacancy = await createVacancy();
    await page.goto(`/#/apply?vacancy=${vacancy.id}&lang=en`);
    await page.getByLabel(/Full name/).fill("Olena Shevchenko");
    await page.getByLabel(/Date of birth/).fill("1994-03-12");
    await page.getByLabel(/Phone/).fill("+380501234567");
    const document = page.getByLabel(/Ukrainian passport or ID card number/);
    await document.fill("12.345.678");
    await page.getByRole("checkbox").check();

    await page.getByRole("button", { name: "Submit" }).click();
    await expect(document).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByRole("alert")).toHaveText("Please check this value");

    await document.fill("AB123456");
    await page.getByRole("button", { name: "Submit" }).click();

    await expect(page.getByText(/^A-[2-9A-HJ-NP-Z]{8}$/)).toBeVisible();
  });

  test("offers a retry when the vacancy cannot be loaded", async ({ page }) => {
    const vacancy = await createVacancy();
    const functionUrl = "**/functions/v1/apply?**";
    await page.route(functionUrl, (route) => route.abort());
    await page.goto(`/#/apply?vacancy=${vacancy.id}&lang=en`);
    const retry = page.getByRole("button", { name: "Try again" });
    await expect(retry).toBeVisible({ timeout: 10_000 });

    await page.unroute(functionUrl);
    await retry.click();

    await expect(page.getByLabel(/Full name/)).toBeVisible();
  });
});

test.describe("saving a public application", () => {
  // Server behaviour only, no browser: one project is enough
  test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, "No user interface involved");
  });

  test("enters the first active stage and starts the history", async () => {
    const vacancy = await createVacancy();

    const response = await apply(vacancy.id);

    expect(response.status).toBe(201);
    const { data: saved } = await adminSupabase
      .from("applications")
      .select("id, stage_id")
      .eq("vacancy_id", vacancy.id)
      .single();
    expect(saved!.stage_id).toBe(vacancy.entryStageId);
    const { data: changes } = await adminSupabase
      .from("application_stage_changes")
      .select("from_stage_id, to_stage_id, to_stage_name")
      .eq("application_id", saved!.id);
    expect(changes).toEqual([
      {
        from_stage_id: null,
        to_stage_id: vacancy.entryStageId,
        to_stage_name: "in_progress",
      },
    ]);
  });

  for (const [name, values] of [
    ["closed", { status: "filled" }],
    ["not public", { is_public: false }],
  ] as const) {
    test(`refuses a vacancy that is ${name} and writes nothing`, async () => {
      const vacancy = await createVacancy(values);

      const response = await apply(vacancy.id);
      const direct = await adminSupabase.rpc("submit_public_application", {
        p_vacancy_id: vacancy.id,
        p_candidate: { first_name: "Olena" },
      });

      expect(response.status).toBe(404);
      expect(direct).toMatchObject({ data: null, error: null });
      await expectNothingSaved();
    });
  }

  test("is not callable without the service role", async ({ createStaff }) => {
    const vacancy = await createVacancy();
    await createStaff({
      first_name: "Rita",
      last_name: "Recruiter",
      email: "rita@agency.test",
      password: "password",
    });
    const client = createClient(API_URL, process.env.VITE_SB_PUBLISHABLE_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const call = () =>
      client.rpc("submit_public_application", {
        p_vacancy_id: vacancy.id,
        p_candidate: { first_name: "Olena" },
      });

    const anonymous = await call();
    await client.auth.signInWithPassword({
      email: "rita@agency.test",
      password: "password",
    });
    const signedIn = await call();

    expect(anonymous.error?.code).toBe("42501");
    expect(signedIn.error?.code).toBe("42501");
    await expectNothingSaved();
  });

  test("refuses a vacancy that closes while the submission waits", async () => {
    const vacancy = await createVacancy();
    const closing = spawn("psql", [DB_URL, "-XAtq", "-v", "ON_ERROR_STOP=1"]);
    try {
      closing.stdin.write(
        `begin;\nupdate public.vacancies set status = 'filled' where id = ${vacancy.id};\nselect 'held';\n`,
      );
      await once(closing.stdout, "data");

      const response = apply(vacancy.id);
      await expect
        .poll(() =>
          execFileSync("psql", [
            DB_URL,
            "-XAtc",
            "select count(*) from pg_stat_activity where wait_event_type = 'Lock' and query like '%submit_public_application%' and pid <> pg_backend_pid()",
          ])
            .toString()
            .trim(),
        )
        .toBe("1");
      closing.stdin.end("commit;\n");

      expect((await response).status).toBe(404);
      await expectNothingSaved();
    } finally {
      closing.kill();
    }
  });
});
