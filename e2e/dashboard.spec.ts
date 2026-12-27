import { adminSupabase as admin, expect, test } from "./fixtures";

const insert = async <T>(table: string, row: object): Promise<T> => {
  const { data, error } = await admin.from(table).insert(row).select().single();
  if (error) throw new Error(`${table}: ${error.message}`);
  return data as T;
};

const tomorrow = () => new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

test.describe("recruiter dashboard", () => {
  let interviewApplicationId: number;

  test.beforeEach(async ({ createStaff }) => {
    const john = await createStaff({
      first_name: "John",
      last_name: "Doe",
      email: "john@doe.com",
      password: "password",
    });
    const mary = await createStaff({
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
    const unit = await insert<{ id: number }>("units", {
      name: "Acme",
      staff_id: john.id,
    });
    const newVacancy = (title: string, staffId: number) =>
      insert<{ id: number }>("vacancies", {
        title,
        unit_id: unit.id,
        pipeline_id: pipeline!.id,
        staff_id: staffId,
      });
    const newCandidate = (first_name: string, last_name: string) =>
      insert<{ id: number }>("candidates", {
        first_name,
        last_name,
        staff_id: john.id,
      });
    const frontendVacancy = await newVacancy(
      "Senior Frontend Engineer",
      john.id,
    );
    const dataVacancy = await newVacancy("Data Engineer", mary.id);
    const ada = await newCandidate("Ada", "Lovelace");
    const alan = await newCandidate("Alan", "Turing");
    const interviewApplication = await insert<{ id: number }>("applications", {
      vacancy_id: frontendVacancy.id,
      candidate_id: ada.id,
      stage_id: interviewStage.id,
      staff_id: john.id,
    });
    interviewApplicationId = interviewApplication.id;
    await insert("applications", {
      vacancy_id: dataVacancy.id,
      candidate_id: alan.id,
      stage_id: entryStage.id,
      staff_id: mary.id,
    });
    await insert("interviews", {
      application_id: interviewApplication.id,
      stage_id: interviewStage.id,
      scheduled_at: tomorrow(),
      staff_id: john.id,
    });
  });

  test("forgets the work of a vacancy closed without declining", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The mobile dashboard has a different layout");
    const weekAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    await admin
      .from("applications")
      .update({ stage_entered_at: weekAgo.toISOString() })
      .eq("id", interviewApplicationId)
      .throwOnError();
    await admin
      .from("vacancies")
      .update({ status: "cancelled" })
      .eq("title", "Senior Frontend Engineer")
      .throwOnError();

    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();

    const interviews = page.getByRole("region", {
      name: "Upcoming interviews",
    });
    await expect(interviews.getByText("No upcoming interviews")).toBeVisible();
    const health = page.getByRole("region", { name: "Pipeline health" });
    await expect(health).toContainText("0Active applications");
    await expect(health).toContainText("0Stuck over 7 days");
  });

  test("shows my open vacancies and interviews, then the whole team's", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The mobile dashboard has a different layout");
    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();

    // Mine (default): only the vacancies I recruit for
    const openVacancies = page.getByRole("region", { name: "Open vacancies" });
    await expect(
      openVacancies.getByRole("link", { name: /Senior Frontend Engineer/ }),
    ).toBeVisible();
    await expect(
      openVacancies.getByRole("link", { name: /Data Engineer/ }),
    ).toHaveCount(0);
    const interviews = page.getByRole("region", {
      name: "Upcoming interviews",
    });
    await expect(interviews.getByText("Ada Lovelace")).toBeVisible();

    // Everyone: the colleague's vacancy appears
    await page.getByRole("button", { name: "Everyone" }).click();
    await expect(
      openVacancies.getByRole("link", { name: /Data Engineer/ }),
    ).toBeVisible();

    // An interview opens the application panel on its vacancy
    await interviews.getByRole("link", { name: /Ada Lovelace/ }).click();
    await expect(page).toHaveURL(
      new RegExp(`application=${interviewApplicationId}`),
    );
  });
});
