import { expect, test } from "./fixtures";

test.describe("recruiter opening a job", () => {
  test.beforeEach(async ({ createSales, createCompany, createContact }) => {
    const sales = await createSales({
      first_name: "Rita",
      last_name: "Recruiter",
      email: "rita@recruit.com",
      password: "password",
    });
    const company = await createCompany({
      name: "Acme Hiring",
      salesId: sales.id,
    });
    for (const [first_name, last_name] of [
      ["Ada", "Lovelace"],
      ["Grace", "Hopper"],
      ["Alan", "Turing"],
    ]) {
      await createContact({
        first_name,
        last_name,
        title: "Engineer",
        sales_id: sales.id,
        company_id: null,
      });
    }
    void company;
  });

  test("creates a job, adds candidates and sees them in the first column", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The jobs workflow is a desktop screen for now");
    await page.goto("/");
    await page.getByLabel("Email").fill("rita@recruit.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();

    await page.getByRole("link", { name: "Vacancies" }).first().click();
    await expect(page).toHaveURL(/#\/jobs/);
    await page.getByRole("button", { name: "New job" }).click();
    await page
      .getByRole("textbox", { name: "Title", exact: true })
      .last()
      .fill("Head of Engineering");
    await page
      .getByRole("combobox", { name: "Client", exact: true })
      .last()
      .click();
    await page.keyboard.type("Acme");
    await page.getByRole("option", { name: /Acme Hiring/ }).click();
    await page
      .getByRole("combobox", { name: "Job type", exact: true })
      .last()
      .click();
    await page.getByRole("option", { name: "Executive search" }).click();
    await expect(
      page.getByRole("combobox", { name: "Pipeline", exact: true }).last(),
    ).toContainText("Recruitment pipeline");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(
      page.getByRole("heading", { name: "Head of Engineering" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Add candidates" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("checkbox", { name: "Ada Lovelace" }).click();
    await dialog.getByRole("checkbox", { name: "Grace Hopper" }).click();
    await dialog.getByRole("button", { name: "Add 2 candidates" }).click();
    await expect(page.getByText("2 candidates added")).toBeVisible();

    const firstColumn = page.locator("section").first();
    await expect(firstColumn).toContainText("Ada Lovelace");
    await expect(firstColumn).toContainText("Grace Hopper");

    // Adding the same candidate again is skipped and reported
    await page.getByRole("button", { name: "Add candidates" }).first().click();
    const again = page.getByRole("dialog");
    await expect(again.getByText("Already in this job")).toHaveCount(2);
    await again.getByRole("checkbox", { name: "Ada Lovelace" }).click();
    await again.getByRole("checkbox", { name: "Alan Turing" }).click();
    await again.getByRole("button", { name: "Add 2 candidates" }).click();
    await expect(
      page.getByText("1 candidate added. 1 already in this job, skipped"),
    ).toBeVisible();

    // Filling the job offers to reject the remaining candidates
    await page.getByRole("button", { name: "Status", exact: true }).click();
    await page.getByRole("menuitem", { name: "Filled" }).click();
    await page.getByRole("button", { name: "Mark Filled" }).click();
    await expect(
      page.getByText("Job marked Filled, 3 candidates rejected"),
    ).toBeVisible();
  });
});
