import { adminSupabase, expect, test } from "./fixtures";

test.describe("mobile app", () => {
  test.skip(({ isMobile }) => !isMobile, "Mobile Chrome only");

  let staffId: number;

  test.beforeEach(async ({ page, createStaff }) => {
    const staff = await createStaff({
      first_name: "John",
      last_name: "Doe",
      email: "john@doe.com",
      password: "password",
    });
    staffId = staff.id;
    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("link", { name: "Vacancies" })).toBeVisible();
  });

  test("a typed note survives turning the phone", async ({
    page,
    createCandidate,
  }) => {
    // Arrange
    const candidate = await createCandidate({
      first_name: "Jane",
      last_name: "Smith",
      staff_id: staffId,
    });
    await page.goto(`/#/candidates/${candidate.id}/show`);
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await page.getByRole("menuitem", { name: "Note" }).click();
    const note = page.getByRole("textbox", { name: /note/i });
    await note.fill("Call back on Monday");

    // Act
    const { width, height } = page.viewportSize()!;
    await page.setViewportSize({ width: height, height: width });

    // Assert
    await expect(note).toHaveValue("Call back on Monday");
  });

  test("a unit is created from the unit list", async ({ page }) => {
    await page.goto("/#/units");
    await page
      .getByRole("link", { name: /new unit|create unit/i })
      .first()
      .click();
    await page.getByRole("textbox", { name: /^name/i }).fill("Northern office");
    await page.getByRole("button", { name: "Create Unit" }).click();

    await expect(
      page.getByRole("heading", { name: "Northern office" }),
    ).toBeVisible();
  });

  test("a vacancy is opened from search", async ({ page, createUnit }) => {
    // Arrange
    const unit = await createUnit({ name: "Smith Corp", staffId });
    const { data: pipeline } = await adminSupabase
      .from("pipelines")
      .select("id")
      .eq("is_default", true)
      .single();
    const { data: vacancy, error } = await adminSupabase
      .from("vacancies")
      .insert({
        title: "Sourdough baker",
        unit_id: unit.id,
        pipeline_id: pipeline!.id,
        staff_id: staffId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await page.reload();

    // Act
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await page
      .getByPlaceholder(
        "Search candidates, vacancies, units, tasks and notes...",
      )
      .fill("sourdough");
    await page
      .getByRole("group", { name: "Vacancies" })
      .getByRole("option")
      .click();

    // Assert
    await expect(page).toHaveURL(new RegExp(`/vacancies/${vacancy!.id}/show`));
  });
});
