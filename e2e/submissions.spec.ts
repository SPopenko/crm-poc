import { adminSupabase, expect, test } from "./fixtures";

test.describe("unit submissions", () => {
  test("a submitted candidate shows on the Submissions page and the unit page", async ({
    page,
    isMobile,
    createSales,
    createCompany,
    createContact,
  }) => {
    // The submission log is a desktop table; the mobile layout is not designed yet
    test.skip(isMobile, "Submissions table is desktop only");
    const sales = await createSales({
      first_name: "Rita",
      last_name: "Recruiter",
      email: "rita@agency.test",
      password: "password",
    });
    const company = await createCompany({
      name: "Globex Corp",
      salesId: sales.id,
    });
    const candidate = await createContact({
      first_name: "Ada",
      last_name: "Lovelace",
      title: "Engineer",
      sales_id: sales.id,
    });

    const { data: pipeline } = await adminSupabase
      .from("pipelines")
      .select("id")
      .eq("is_default", true)
      .single();
    const { data: stages } = await adminSupabase
      .from("pipeline_stages")
      .select("id, kind")
      .eq("pipeline_id", pipeline!.id)
      .order("position");
    const submittedStage = stages!.find((stage) => stage.kind === "interview");
    const { data: job, error: jobError } = await adminSupabase
      .from("jobs")
      .insert({
        title: "Platform engineer",
        company_id: company.id,
        pipeline_id: pipeline!.id,
        sales_id: sales.id,
      })
      .select("id")
      .single();
    expect(jobError).toBeNull();
    // What moveApplication stamps when a card enters the interview stage
    const { error: applicationError } = await adminSupabase
      .from("applications")
      .insert({
        job_id: job!.id,
        contact_id: candidate.id,
        stage_id: submittedStage!.id,
        submitted_at: new Date().toISOString(),
        submitted_by: sales.id,
      });

    expect(applicationError).toBeNull();

    await page.goto("/");
    await page.getByLabel("Email").fill("rita@agency.test");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();

    // Signed in once the app navigation is rendered (links on every viewport)
    await expect(page.getByRole("link", { name: "Candidates" })).toBeVisible();
    await page.goto("/#/submissions");
    await expect(
      page.getByRole("cell", { name: "Ada Lovelace" }),
    ).toBeVisible();
    await expect(page.getByText("Platform engineer")).toBeVisible();
    await expect(page.getByRole("row", { name: /Ada Lovelace/ })).toContainText(
      "Interview",
    );
    await page.getByRole("tab", { name: "This week" }).click();
    await expect(
      page.getByRole("cell", { name: "Ada Lovelace" }),
    ).toBeVisible();

    await page.goto(`/#/companies/${company.id}/show/submissions`);
    await expect(page.getByText("Ada Lovelace")).toBeVisible();
  });
});
