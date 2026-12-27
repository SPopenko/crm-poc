import { expect, test } from "./fixtures";

test("a unit's activity lists only the unit, and a candidate is found by employer", async ({
  page,
  isMobile,
  createStaff,
  createUnit,
  createCandidate,
}) => {
  test.skip(isMobile, "The unit page and this search are desktop screens");
  const staff = await createStaff({
    first_name: "Rita",
    last_name: "Recruiter",
    email: "rita@recruit.com",
    password: "password",
  });
  const unit = await createUnit({ name: "Acme Hiring", staffId: staff.id });
  await createCandidate({
    first_name: "Ada",
    last_name: "Lovelace",
    title: "Engineer",
    current_company: "Globex",
    staff_id: staff.id,
    notes: [{ text: "Met at a conference." }],
  });

  await page.goto("/");
  await page.getByLabel("Email").fill("rita@recruit.com");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Latest Activity")).toBeVisible();

  await page.goto(`/#/units/${unit.id}/show`);
  await page.getByRole("tab", { name: "Activity" }).click();
  const activity = page.getByRole("tabpanel");
  await expect(activity).toContainText("Acme Hiring");
  await expect(activity).not.toContainText("Ada Lovelace");

  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page
    .getByPlaceholder("Search candidates, vacancies, units, tasks and notes...")
    .fill("globex");
  const candidates = page.getByRole("group", { name: "Candidates" });
  await expect(candidates.getByRole("option")).toContainText("Ada Lovelace");
  await expect(candidates.getByRole("option")).toContainText("Globex");
});
