import { test, expect } from "./fixtures";

test("user adds a tag to several candidates", async ({
  page,
  isMobile,
  createCandidate,
  createStaff,
  menu,
  dismissToast,
}) => {
  test.skip(isMobile, "Bulk tag is only available on desktop");

  const staff = await createStaff({
    email: "john@doe.com",
    first_name: "John",
    last_name: "Doe",
    password: "password",
  });

  await createCandidate({
    first_name: "Ada",
    last_name: "Lovelace",
    staff_id: staff.id,
    title: "CTO",
  });
  await createCandidate({
    first_name: "Grace",
    last_name: "Hopper",
    staff_id: staff.id,
    title: "Rear Admiral",
  });

  await page.goto("/");

  await page.getByLabel("Email").fill("john@doe.com");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveTitle(/Recruiting CRM/);
  await expect(page.getByRole("link", { name: "Candidates" })).toBeVisible();

  await menu.goToCandidates();
  await expect(page.getByText("Ada Lovelace")).toBeVisible();
  await expect(page.getByText("Grace Hopper")).toBeVisible();

  const checkboxes = page.getByRole("checkbox");
  await checkboxes.nth(1).click();
  await page.getByRole("button", { name: /select all/i }).click();

  await page.getByRole("button", { name: /^Tag$/ }).click();
  await page.getByRole("button", { name: "Create new tag" }).click();
  await page.getByLabel("Tag name").fill("Prospect");
  await page.getByRole("button", { name: "Save" }).click();

  await dismissToast("Tag added to 2 candidates");

  await expect(
    page.getByText("Grace Hopper").locator("xpath=ancestor::a[1]"),
  ).toContainText("Prospect");
  await expect(
    page.getByText("Ada Lovelace").locator("xpath=ancestor::a[1]"),
  ).toContainText("Prospect");
});
