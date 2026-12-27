import { test, expect } from "./fixtures";

test("user onboarding", async ({ page }) => {
  await page.goto("/");

  // Expect a title "to contain" a substring.
  await expect(page).toHaveTitle(/Recruiting CRM/);
  await expect(page.getByText("Welcome to Recruiting CRM")).toBeVisible();

  await page.getByLabel("First name").fill("John");
  await page.getByLabel("Last name").fill("Doe");
  await page.getByLabel("Email").fill("john@doe.com");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Create account" }).click();

  // A new account sees the recruiter onboarding steps
  await expect(page.getByText("What's next?")).toBeVisible();
  await expect(page.getByText("0/3 done")).toBeVisible();
  await expect(page.getByText("Add your first unit")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Open a vacancy" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Import data" })).toBeVisible();

  // Later steps wait for the earlier ones
  await expect(
    page.getByRole("link", { name: "Open a vacancy" }),
  ).toHaveAttribute("aria-disabled", "true");
  await expect(
    page.getByRole("link", { name: "Go to the vacancy" }),
  ).toHaveAttribute("aria-disabled", "true");

  await page.getByRole("link", { name: "Add a unit" }).click();
  await expect(page).toHaveURL(/units\/create/);
});
