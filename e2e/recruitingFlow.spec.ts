import type { Page } from "@playwright/test";
import { adminSupabase, expect, test } from "./fixtures";

const signIn = async (page: Page, email: string, password: string) => {
  await page.goto("/");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("link", { name: "Candidates" })).toBeVisible();
};

test.describe("recruiting flow", () => {
  test("a public application ends as a recommendation shown on the dashboard", async ({
    page,
    isMobile,
    createStaff,
    createUnit,
  }) => {
    test.skip(isMobile, "The mobile app has no vacancy pages");
    const staff = await createStaff({
      first_name: "Rita",
      last_name: "Recruiter",
      email: "rita@agency.test",
      password: "password",
    });
    const unit = await createUnit({
      name: "Globex Unit",
      staffId: staff.id,
    });
    const { data: pipeline } = await adminSupabase
      .from("pipelines")
      .select("id")
      .eq("is_default", true)
      .single();
    // No recruiter yet: the first one who takes the vacancy works it
    const { data: vacancy, error: vacancyError } = await adminSupabase
      .from("vacancies")
      .insert({
        title: "Systems technician",
        unit_id: unit.id,
        pipeline_id: pipeline!.id,
        is_public: true,
      })
      .select("id")
      .single();
    expect(vacancyError).toBeNull();

    // 1. A candidate applies through the public form, with no account
    await page.goto(`/#/apply?vacancy=${vacancy!.id}&lang=en`);
    await page.getByLabel(/Full name/).fill("Olena Shevchenko");
    await page.getByLabel(/Date of birth/).fill("1994-03-12");
    await page.getByLabel(/Phone/).fill("+380501234567");
    await page
      .getByLabel(/Ukrainian passport or ID card number/)
      .fill("AB123456");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Submit" }).click();
    await expect(page.getByText(/^A-[2-9A-HJ-NP-Z]{8}$/)).toBeVisible();

    const { data: application } = await adminSupabase
      .from("applications")
      .select("id, candidate_id, candidates(candidate_code)")
      .eq("vacancy_id", vacancy!.id)
      .single();
    expect(application).not.toBeNull();

    // 2. The recruiter takes the vacancy and works the pipeline
    await signIn(page, "rita@agency.test", "password");
    await page.goto(`/#/vacancies/${vacancy!.id}/show`);
    await page.getByRole("button", { name: "Take this vacancy" }).click();
    await expect(
      page.getByRole("button", { name: "Take this vacancy" }),
    ).toBeHidden();

    await page.goto(
      `/#/vacancies/${vacancy!.id}/show?application=${application!.id}`,
    );
    const stageSelect = page.getByLabel(
      "Move Olena Shevchenko to another stage",
    );
    await expect(stageSelect).toBeVisible();
    await stageSelect.selectOption({ label: "Screening call" });
    await expect(stageSelect.locator("option:checked")).toHaveText(
      "Screening call",
    );
    await stageSelect.selectOption({ label: "Documents check" });
    await expect(stageSelect.locator("option:checked")).toHaveText(
      "Documents check",
    );

    // 3. Interview stage opens the schedule dialog; the candidate is submitted
    await stageSelect.selectOption({ label: "Interview" });
    await page
      .getByRole("dialog")
      .last()
      .getByRole("button", { name: "Schedule", exact: true })
      .click();
    await expect(stageSelect.locator("option:checked")).toHaveText("Interview");
    await expect
      .poll(async () => {
        const { data } = await adminSupabase
          .from("applications")
          .select("submitted_at")
          .eq("id", application!.id)
          .single();
        return data?.submitted_at != null;
      })
      .toBe(true);

    // 4. Recommend: the letter is issued and the vacancy is marked Filled
    await stageSelect.selectOption({ label: "Recommended" });
    const dialog = page.getByRole("dialog").last();
    await expect(
      dialog.getByRole("button", { name: "Confirm recommendation" }),
    ).toBeEnabled();
    await dialog
      .getByRole("button", { name: "Confirm recommendation" })
      .click();
    await expect(stageSelect.locator("option:checked")).toHaveText(
      "Recommended",
    );

    await expect
      .poll(async () => {
        const { data } = await adminSupabase
          .from("vacancies")
          .select("status")
          .eq("id", vacancy!.id)
          .single();
        return data?.status;
      })
      .toBe("filled");
    const { count: letters } = await adminSupabase
      .from("recommendation_letters")
      .select("id", { count: "exact", head: true })
      .eq("application_id", application!.id);
    expect(letters).toBe(1);

    // 5. The dashboard lists the recommendation
    await page.goto("/#/");
    await expect(page.getByText("Recent recommendations")).toBeVisible();
    await expect(
      page.getByRole("link", { name: /^Olena Shevchenko Systems technician/ }),
    ).toBeVisible();
  });
});
