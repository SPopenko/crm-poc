import { expect, test } from "./fixtures";

test.describe("user adding a task", () => {
  test.beforeEach(async ({ createStaff, createCandidate, createUnit }) => {
    const staff = await createStaff({
      first_name: "John",
      last_name: "Doe",
      email: "john@doe.com",
      password: "password",
    });

    const unit = await createUnit({
      name: "Smith Corp",
      staffId: staff.id,
    });

    await createCandidate({
      first_name: "Jane",
      last_name: "Smith",
      title: "CEO",
      staff_id: staff.id,
      unit_id: unit.id,
      notes: [{ text: "Met at a conference." }],
    });

    await createCandidate({
      first_name: "Bob",
      last_name: "Johnson",
      title: "CTO",
      staff_id: staff.id,
      unit_id: unit.id,
    });

    await createCandidate({
      first_name: "Alice",
      last_name: "Williams",
      title: "CFO",
      staff_id: staff.id,
      unit_id: unit.id,
    });
  });
  test("user adding a task", async ({ page, isMobile, menu, dismissToast }) => {
    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveTitle(/Recruiting CRM/);
    await expect(page.getByText("Latest Activity")).toBeVisible();

    await menu.goToCandidates();
    // The dashboard names the candidate too: wait until the list replaced it
    await expect(page.getByText("Latest Activity")).toBeHidden();

    await page.getByText("Jane Smith").click();
    await page.waitForLoadState("networkidle");

    if (isMobile) {
      await page.getByRole("button", { name: "Create" }).click();
      await page.getByRole("menuitem", { name: "Task" }).click();
    } else {
      await page.getByRole("button", { name: "Add Task" }).click();
    }
    await page.getByLabel("Description *").fill("Follow up with Jane");
    await page.getByLabel("Due date").fill("2026-04-11T21:00");
    await page.getByLabel("Type").click();
    await page.getByRole("option", { name: "Call" }).click();

    await page.getByRole("button", { name: "Save" }).click();

    // Mobile shows no success snackbar
    if (!isMobile) {
      await dismissToast("Task added");
    }

    if (isMobile) {
      await expect(page.getByLabel("Description *")).toBeHidden();
      await expect(page.getByText("1 task")).toBeVisible();
      await page.getByText("1 task").click();

      await expect(page.getByText("Follow up with Jane")).toBeVisible();
      await expect(page.getByText("due 4/11/2026, 9:00:00 PM")).toBeVisible();
    } else {
      await expect(page.getByText("Tasks")).toBeVisible();

      await expect(page.getByText("Tasks").locator("..")).toHaveText(
        /Follow up with Jane/,
      );
      await menu.goToDashboard();

      await expect(page.getByText("Upcoming Tasks")).toBeVisible();
      await expect(
        page.getByText("Upcoming Tasks").locator("../.."),
      ).toHaveText(/Follow up with Jane/);
      await expect(
        page.getByText("Follow up with Jane").locator(".."),
      ).toHaveText(
        "Call Follow up with Janedue 4/11/2026, 9:00:00 PM (Re: Jane Smith)",
      );
    }
  });
});
