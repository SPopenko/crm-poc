import { adminSupabase as admin, expect, test } from "./fixtures";

const insert = async <T>(table: string, row: object): Promise<T> => {
  const { data, error } = await admin.from(table).insert(row).select().single();
  if (error) throw new Error(`${table}: ${error.message}`);
  return data as T;
};

const tomorrow = () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

test.describe("recruiter dashboard", () => {
  let interviewApplicationId: number;

  test.beforeEach(async ({ createSales }) => {
    const john = await createSales({
      first_name: "John",
      last_name: "Doe",
      email: "john@doe.com",
      password: "password",
    });
    const mary = await createSales({
      first_name: "Mary",
      last_name: "Poppins",
      email: "mary@poppins.com",
      password: "password",
    });
    const { data: pipeline } = await admin
      .from("pipelines")
      .select("id")
      .eq("is_default", true)
      .single();
    const { data: stages } = await admin
      .from("pipeline_stages")
      .select("id, kind, position")
      .eq("pipeline_id", pipeline!.id)
      .order("position");
    const entryStage = stages![0];
    const interviewStage = stages!.find(({ kind }) => kind === "interview")!;
    const { data: jobType } = await admin
      .from("job_types")
      .select("id")
      .eq("pipeline_id", pipeline!.id)
      .limit(1)
      .single();
    const company = await insert<{ id: number }>("companies", {
      name: "Acme",
      sales_id: john.id,
    });
    const newJob = (title: string, salesId: number) =>
      insert<{ id: number }>("jobs", {
        title,
        company_id: company.id,
        job_type_id: jobType!.id,
        pipeline_id: pipeline!.id,
        sales_id: salesId,
      });
    const newCandidate = (first_name: string, last_name: string) =>
      insert<{ id: number }>("contacts", {
        first_name,
        last_name,
        sales_id: john.id,
      });
    const frontendJob = await newJob("Senior Frontend Engineer", john.id);
    const dataJob = await newJob("Data Engineer", mary.id);
    const ada = await newCandidate("Ada", "Lovelace");
    const alan = await newCandidate("Alan", "Turing");
    const interviewApplication = await insert<{ id: number }>("applications", {
      job_id: frontendJob.id,
      contact_id: ada.id,
      stage_id: interviewStage.id,
      sales_id: john.id,
    });
    interviewApplicationId = interviewApplication.id;
    await insert("applications", {
      job_id: dataJob.id,
      contact_id: alan.id,
      stage_id: entryStage.id,
      sales_id: mary.id,
    });
    await insert("interviews", {
      application_id: interviewApplication.id,
      stage_id: interviewStage.id,
      scheduled_at: tomorrow(),
      sales_id: john.id,
    });
  });

  test("shows my open jobs and interviews, then the whole team's", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The mobile dashboard has a different layout");
    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();

    // Mine (default): only the jobs I recruit for
    const openJobs = page.getByRole("region", { name: "Open vacancies" });
    await expect(
      openJobs.getByRole("link", { name: /Senior Frontend Engineer/ }),
    ).toBeVisible();
    await expect(
      openJobs.getByRole("link", { name: /Data Engineer/ }),
    ).toHaveCount(0);
    const interviews = page.getByRole("region", {
      name: "Upcoming interviews",
    });
    await expect(interviews.getByText("Ada Lovelace")).toBeVisible();

    // Everyone: the colleague's job appears
    await page.getByRole("button", { name: "Everyone" }).click();
    await expect(
      openJobs.getByRole("link", { name: /Data Engineer/ }),
    ).toBeVisible();

    // An interview opens the application panel on its job
    await interviews.getByRole("link", { name: /Ada Lovelace/ }).click();
    await expect(page).toHaveURL(
      new RegExp(`application=${interviewApplicationId}`),
    );
  });
});
