import { createClient } from "@supabase/supabase-js";

import { expect, test } from "./fixtures";

// Recruiting records the shared fixtures don't create yet (E05 only needs a
// job and two applications on the seeded default pipeline).
const adminSupabase = createClient(
  process.env.VITE_SUPABASE_URL ?? "http://127.0.0.1:54341",
  process.env.SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

const single = async <T>(
  query: PromiseLike<{ data: T | null; error: { message: string } | null }>,
): Promise<T> => {
  const { data, error } = await query;
  if (error || data == null) {
    throw new Error(`Failed to set up the job board: ${error?.message}`);
  }
  return data;
};

test.describe("job pipeline board", () => {
  let jobId: number;

  test.beforeEach(async ({ createSales, createCompany, createContact }) => {
    const sales = await createSales({
      first_name: "John",
      last_name: "Doe",
      email: "john@doe.com",
      password: "password",
    });
    const company = await createCompany({
      name: "Lumora Software",
      salesId: sales.id,
    });
    const ada = await createContact({
      first_name: "Ada",
      last_name: "Lovelace",
      title: "Frontend engineer",
      sales_id: sales.id,
    });
    const alan = await createContact({
      first_name: "Alan",
      last_name: "Turing",
      title: "Backend engineer",
      sales_id: sales.id,
    });
    const jobType = await single(
      adminSupabase
        .from("job_types")
        .select("id, pipeline_id")
        .order("id")
        .limit(1)
        .single<{ id: number; pipeline_id: number }>(),
    );
    const firstStage = await single(
      adminSupabase
        .from("pipeline_stages")
        .select("id")
        .eq("pipeline_id", jobType.pipeline_id)
        .order("position")
        .limit(1)
        .single<{ id: number }>(),
    );
    const job = await single(
      adminSupabase
        .from("jobs")
        .insert({
          title: "Senior Frontend Engineer",
          company_id: company.id,
          job_type_id: jobType.id,
          pipeline_id: jobType.pipeline_id,
          status: "active",
          workplace: "hybrid",
          employment_type: "permanent",
          openings: 1,
          skills: [],
          sales_id: sales.id,
        })
        .select("id")
        .single<{ id: number }>(),
    );
    const { error } = await adminSupabase.from("applications").insert(
      [ada, alan].map((contact, index) => ({
        job_id: job.id,
        contact_id: contact.id,
        stage_id: firstStage.id,
        stage_entered_at: new Date().toISOString(),
        index,
        sales_id: sales.id,
      })),
    );
    if (error) {
      throw new Error(`Failed to create applications: ${error.message}`);
    }
    jobId = job.id;
  });

  test("drag a card to the next stage", async ({ page, isMobile }) => {
    test.skip(isMobile, "Mobile moves cards with the stage select");

    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("link", { name: "Vacancies" })).toBeVisible();

    await page.goto(`/#/jobs/${jobId}/show`);
    const firstColumn = page.locator("section[data-stage-id]").first();
    const secondColumn = page.locator("section[data-stage-id]").nth(1);
    const card = firstColumn.getByRole("listitem", { name: "Ada Lovelace" });
    await expect(card).toBeVisible();

    // keyboard drag and drop: lift, move to the next column, drop
    const historyWritten = page.waitForResponse(
      (response) =>
        response.url().includes("/rest/v1/application_stage_changes") &&
        response.request().method() === "POST",
    );
    await card.focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Space");

    await expect(
      secondColumn.getByRole("listitem", { name: "Ada Lovelace" }),
    ).toBeVisible();

    // the move is stored with its history: it survives a reload
    expect((await historyWritten).ok()).toBe(true);
    await page.reload();
    await expect(
      page
        .locator("section[data-stage-id]")
        .nth(1)
        .getByRole("listitem", { name: "Ada Lovelace" }),
    ).toBeVisible();
  });
});
