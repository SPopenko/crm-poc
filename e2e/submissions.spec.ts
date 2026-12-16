import { adminSupabase, expect, test } from "./fixtures";

test.describe("client submissions", () => {
  test("a submitted candidate shows on the Submissions page and the client page", async ({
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

    const { data: jobType } = await adminSupabase
      .from("job_types")
      .select("id, pipeline_id")
      .order("id")
      .limit(1)
      .single();
    const { data: stages } = await adminSupabase
      .from("pipeline_stages")
      .select("id, kind")
      .eq("pipeline_id", jobType!.pipeline_id)
      .order("position");
    const submittedStage = stages!.find((stage) => stage.kind === "interview");
    const { data: job, error: jobError } = await adminSupabase
      .from("jobs")
      .insert({
        title: "Platform engineer",
        company_id: company.id,
        job_type_id: jobType!.id,
        pipeline_id: jobType!.pipeline_id,
        sales_id: sales.id,
      })
      .select("id")
      .single();
    expect(jobError).toBeNull();
    // What moveApplication stamps when a card enters a submitted stage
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
