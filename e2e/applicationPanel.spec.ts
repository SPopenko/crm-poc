import { createClient } from "@supabase/supabase-js";
import { expect, test } from "./fixtures";

const admin = createClient(
  process.env.VITE_SUPABASE_URL ?? "http://127.0.0.1:54341",
  process.env.SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

const insert = async <T>(table: string, row: object): Promise<T> => {
  const { data, error } = await admin.from(table).insert(row).select().single();
  if (error) throw new Error(`${table}: ${error.message}`);
  return data as T;
};

test.describe("application panel", () => {
  let jobId: number;
  let applicationId: number;

  test.beforeEach(async ({ createSales }) => {
    const sales = await createSales({
      first_name: "John",
      last_name: "Doe",
      email: "john@doe.com",
      password: "password",
    });
    const { data: pipeline } = await admin
      .from("pipelines")
      .select("id")
      .eq("is_default", true)
      .single();
    const { data: stage } = await admin
      .from("pipeline_stages")
      .select("id")
      .eq("pipeline_id", pipeline!.id)
      .eq("kind", "interview")
      .single();
    const { data: jobType } = await admin
      .from("job_types")
      .select("id")
      .eq("pipeline_id", pipeline!.id)
      .limit(1)
      .single();
    const company = await insert<{ id: number }>("companies", {
      name: "Acme",
      sales_id: sales.id,
    });
    const contact = await insert<{ id: number }>("contacts", {
      first_name: "Ada",
      last_name: "Lovelace",
      sales_id: sales.id,
    });
    const job = await insert<{ id: number }>("jobs", {
      title: "Senior Frontend Engineer",
      company_id: company.id,
      job_type_id: jobType!.id,
      pipeline_id: pipeline!.id,
      sales_id: sales.id,
    });
    jobId = job.id;
    const application = await insert<{ id: number }>("applications", {
      job_id: job.id,
      contact_id: contact.id,
      stage_id: stage!.id,
      sales_id: sales.id,
    });
    applicationId = application.id;
  });

  test("schedule an interview from the panel", async ({ page, isMobile }) => {
    test.skip(isMobile, "The mobile app has no job pages");
    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();

    // wait for the signed-in app before navigating by URL
    await expect(page.getByLabel("Email")).toBeHidden();

    await page.goto(`/#/jobs/${jobId}/show?application=${applicationId}`);
    await expect(
      page.getByRole("link", { name: "Ada Lovelace" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Schedule interview" }).click();
    await page.getByLabel("Notes").fill("Bring the signed form");
    await page
      .getByRole("dialog")
      .last()
      .getByRole("button", { name: "Schedule" })
      .click();

    await expect(page.getByText("Scheduled", { exact: true })).toBeVisible();

    await page.goBack();
    await expect(page).not.toHaveURL(/application=/);
  });
});
