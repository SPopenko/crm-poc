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

test.describe("offers and placements", () => {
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
      .eq("kind", "offer")
      .single();
    const { data: jobType } = await admin
      .from("job_types")
      .select("id")
      .eq("pipeline_id", pipeline!.id)
      .limit(1)
      .single();
    const company = await insert<{ id: number }>("companies", {
      name: "Acme",
      fee_percent: 18,
      guarantee_days: 60,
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
      openings: 1,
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

  test("offer, accept, place and fill the job", async ({ page, isMobile }) => {
    test.skip(isMobile, "The mobile app has no job pages");
    const failures: string[] = [];
    page.on("response", async (response) => {
      if (response.status() >= 400) {
        failures.push(
          `${response.status()} ${response.request().method()} ${response.url()} ${(await response.text().catch(() => "")).slice(0, 300)}`,
        );
      }
    });
    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByLabel("Email")).toBeHidden();

    await page.goto(`/#/jobs/${jobId}/show?application=${applicationId}`);
    await expect(
      page.getByRole("link", { name: "Ada Lovelace" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "New offer" }).click();
    await page.getByLabel("Salary").fill("100000");
    await page.getByLabel("Start date").fill("2027-01-01");
    await page.getByRole("button", { name: "Save" }).click();

    const offers = page.getByRole("region", { name: "Offers" });
    await expect(offers.getByText("100,000")).toBeVisible();
    await offers.getByLabel("Status").selectOption("accepted");

    await page.getByRole("button", { name: "Place", exact: true }).click();
    const placement = page.getByRole("dialog", { name: "Place Ada Lovelace" });
    await expect(placement.getByLabel("Fee amount")).toHaveValue("18000");
    await placement.getByRole("button", { name: "Place", exact: true }).click();

    const markFilled = page.getByRole("button", {
      name: "Mark filled and reject others",
    });
    await expect(markFilled)
      .toBeVisible({ timeout: 10_000 })
      .catch(async (error: unknown) => {
        const text = await page.locator("body").innerText();
        throw new Error(
          `${String(error)}\nFailed requests:\n${failures.join("\n")}\nPage text:\n${text.slice(0, 2000)}`,
        );
      });
    await markFilled.click();

    const section = page.getByRole("region", { name: "Placement" });
    await expect(section.getByText("18,000")).toBeVisible();

    await page.goto("/#/placements");
    await expect(page.getByText("Senior Frontend Engineer")).toBeVisible();
  });
});
