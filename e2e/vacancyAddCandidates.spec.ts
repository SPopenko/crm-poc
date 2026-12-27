import { expect, test } from "./fixtures";

test.describe("recruiter opening a vacancy", () => {
  test.beforeEach(async ({ createStaff, createUnit, createCandidate }) => {
    const staff = await createStaff({
      first_name: "Rita",
      last_name: "Recruiter",
      email: "rita@recruit.com",
      password: "password",
    });
    const unit = await createUnit({
      name: "Acme Hiring",
      staffId: staff.id,
    });
    for (const [first_name, last_name] of [
      ["Ada", "Lovelace"],
      ["Grace", "Hopper"],
      ["Alan", "Turing"],
    ]) {
      await createCandidate({
        first_name,
        last_name,
        title: "Engineer",
        staff_id: staff.id,
        unit_id: null,
      });
    }
    void unit;
  });

  test("creates a vacancy, adds candidates and sees them in the first column", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The vacancies workflow is a desktop screen for now");
    await page.goto("/");
    await page.getByLabel("Email").fill("rita@recruit.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();

    await page.getByRole("link", { name: "Vacancies" }).first().click();
    await expect(page).toHaveURL(/#\/vacancies/);
    await page.getByRole("button", { name: "New vacancy" }).click();
    await page
      .getByRole("textbox", { name: "Title", exact: true })
      .last()
      .fill("Head of Engineering");
    await page
      .getByRole("combobox", { name: "Unit", exact: true })
      .last()
      .click();
    await page.keyboard.type("Acme");
    await page.getByRole("option", { name: /Acme Hiring/ }).click();
    await page.getByLabel(/^Position code/).fill("EXEC-1");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(
      page.getByRole("heading", { name: "Head of Engineering" }),
    ).toBeVisible();

    // saved without a recruiter: unassigned until someone takes it
    await page.getByRole("button", { name: "Take this vacancy" }).click();

    await page.getByRole("button", { name: "Add candidates" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("checkbox", { name: "Ada Lovelace" }).click();
    await dialog.getByRole("checkbox", { name: "Grace Hopper" }).click();
    await dialog.getByRole("button", { name: "Add 2 candidates" }).click();
    await expect(page.getByText("2 candidates added")).toBeVisible();

    const firstColumn = page.locator("section").first();
    await expect(firstColumn).toContainText("Ada Lovelace");
    await expect(firstColumn).toContainText("Grace Hopper");

    // A candidate already on the vacancy cannot be selected again
    await page.getByRole("button", { name: "Add candidates" }).first().click();
    const again = page.getByRole("dialog");
    await expect(again.getByText("Already added")).toHaveCount(2);
    await expect(
      again.getByRole("checkbox", { name: "Ada Lovelace" }),
    ).toBeDisabled();
    await again.getByRole("checkbox", { name: "Alan Turing" }).click();
    await again.getByRole("button", { name: "Add 1 candidate" }).click();
    await expect(page.getByText("1 candidate added")).toBeVisible();

    // Filling the vacancy declines the remaining candidates
    await page.getByRole("button", { name: "Status", exact: true }).click();
    await page.getByRole("menuitem", { name: "Filled" }).click();
    await page.getByRole("button", { name: "Set Filled" }).click();
    await expect(
      page.getByText("Vacancy set to Filled, 3 candidates declined"),
    ).toBeVisible();
  });
});
