import { createClient } from "@supabase/supabase-js";

import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";

const adminSupabase = createClient(
  process.env.VITE_SUPABASE_URL ?? "http://127.0.0.1:54341",
  process.env.SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

const unwrap = <T>(result: {
  data: T | null;
  error: { message: string } | null;
}) => {
  if (result.error || !result.data) {
    throw new Error(result.error?.message ?? "No data returned");
  }
  return result.data;
};

/** One open job with one candidate in the first stage of the job type's pipeline */
const createJobWithApplication = async (salesId: number) => {
  const company = unwrap(
    await adminSupabase
      .from("companies")
      .insert({ name: "Smith Corp", sales_id: salesId })
      .select("id")
      .single(),
  );
  const candidate = unwrap(
    await adminSupabase
      .from("contacts")
      .insert({
        first_name: "Jane",
        last_name: "Smith",
        sales_id: salesId,
        first_seen: new Date().toISOString(),
        last_seen: new Date().toISOString(),
        has_newsletter: false,
        tags: [],
        gender: "unknown",
        status: "new",
        background: "",
        email_jsonb: [],
        phone_jsonb: [],
      })
      .select("id")
      .single(),
  );
  const jobType = unwrap(
    await adminSupabase
      .from("job_types")
      .select("id, pipeline_id")
      .order("id")
      .limit(1)
      .single(),
  );
  const firstStage = unwrap(
    await adminSupabase
      .from("pipeline_stages")
      .select("id")
      .eq("pipeline_id", jobType.pipeline_id)
      .order("position")
      .limit(1)
      .single(),
  );
  const job = unwrap(
    await adminSupabase
      .from("jobs")
      .insert({
        title: "Backend Engineer",
        company_id: company.id,
        job_type_id: jobType.id,
        pipeline_id: jobType.pipeline_id,
        sales_id: salesId,
      })
      .select("id")
      .single(),
  );
  await adminSupabase.from("applications").insert({
    job_id: job.id,
    contact_id: candidate.id,
    stage_id: firstStage.id,
    sales_id: salesId,
  });
  return job.id as number;
};

/** Waits for the visible text input showing this value (inputs expose it as a property, not an attribute) */
const inputWithValue = async (page: Page, value: string) => {
  await expect
    .poll(() =>
      page.evaluate(
        (expected) =>
          [...document.querySelectorAll("input")].some(
            (input) => input.value === expected && input.checkVisibility(),
          ),
        value,
      ),
    )
    .toBe(true);
  const handle = await page.evaluateHandle(
    (expected) =>
      [...document.querySelectorAll("input")].find(
        (input) => input.value === expected && input.checkVisibility(),
      )!,
    value,
  );
  return handle.asElement()!;
};

test.describe("settings: rejection reasons", () => {
  test("a renamed rejection reason shows up in the reject dialog", async ({
    page,
    createSales,
    isMobile,
  }) => {
    test.skip(isMobile, "Mobile moves cards with the stage select");

    // Arrange
    const sales = await createSales({
      first_name: "John",
      last_name: "Doe",
      email: "john@doe.com",
      password: "password",
      administrator: true,
    });
    // The fixtures empty the singleton configuration row that a real database has
    await adminSupabase.from("configuration").insert({ id: 1, config: {} });
    const jobId = await createJobWithApplication(sales.id);
    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("link", { name: "Vacancies" })).toBeVisible();

    // Act: rename "Requirements not met" in Settings and save
    await page.goto("/#/settings");
    await (
      await inputWithValue(page, "Requirements not met")
    ).fill("Skills mismatch");
    // The dev build re-renders every mounted tab on submit, which can take seconds
    await page.getByRole("button", { name: "Save" }).click({ timeout: 30_000 });
    await expect(
      page.getByText("Configuration saved successfully"),
    ).toBeVisible();

    // Assert: the stored setting survives a reload...
    await page.reload();
    await inputWithValue(page, "Skills mismatch");

    // ...and the reject dialog offers the new label: open the application and
    // move it to Declined
    await page.goto(`/#/jobs/${jobId}/show`);
    await page
      .locator("section[data-stage-id]")
      .first()
      .getByRole("listitem", { name: "Jane Smith" })
      .click();
    await page
      .getByLabel("Move Jane Smith to another stage")
      .selectOption({ label: "Declined" });

    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Skills mismatch");
    await expect(dialog).not.toContainText("Requirements not met");
  });
});
