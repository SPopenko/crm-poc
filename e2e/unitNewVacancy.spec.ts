import { adminSupabase, expect, test } from "./fixtures";

test("opens the vacancy form from the unit page and saves it for that unit", async ({
  page,
  createStaff,
  createUnit,
}) => {
  const staff = await createStaff({
    first_name: "Rita",
    last_name: "Recruiter",
    email: "rita@recruit.com",
    password: "password",
  });
  const unit = await createUnit({ name: "Acme Hiring", staffId: staff.id });

  await page.goto("/");
  await page.getByLabel("Email").fill("rita@recruit.com");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("link", { name: "Dashboard" }).first(),
  ).toBeVisible();

  await page.goto(`/#/units/${unit.id}/show`);
  await page.getByRole("button", { name: "New vacancy" }).click();

  const form = page.getByRole("dialog");
  await expect(
    form.getByRole("combobox", { name: "Unit", exact: true }),
  ).toContainText("Acme Hiring");
  await form
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("Radio operator");
  await form.getByRole("textbox", { name: /^Position code/ }).fill("EXEC-2");
  await form.getByRole("button", { name: "Save" }).click();

  await expect(
    page.getByRole("heading", { name: "Radio operator" }),
  ).toBeVisible();
  const { data } = await adminSupabase
    .from("vacancies")
    .select("unit_id")
    .eq("title", "Radio operator")
    .single();
  expect(data?.unit_id).toBe(unit.id);
});
