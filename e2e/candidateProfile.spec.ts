import { adminSupabase, expect, test } from "./fixtures";

test.describe("candidate profile", () => {
  test.beforeEach(async ({ createStaff, createCandidate }) => {
    const staff = await createStaff({
      first_name: "John",
      last_name: "Doe",
      email: "john@doe.com",
      password: "password",
    });

    await createCandidate({
      first_name: "Ricky",
      last_name: "Rice",
      title: "Frontend developer",
      staff_id: staff.id,
    });
  });

  test("log a call from the profile", async ({ page, isMobile, menu }) => {
    test.skip(isMobile, "Quick actions are covered on desktop");
    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveTitle(/Recruiting CRM/);

    await menu.goToCandidates();
    await page.waitForLoadState("networkidle");
    await page.getByText("Ricky Rice").click();

    await expect(page.getByText("Availability unknown")).toBeVisible();
    await expect(
      page.getByRole("group", { name: "Quick actions" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Log activity" }).click();
    await page.getByRole("radio", { name: "Call" }).click();
    await page.getByPlaceholder("Add a note").fill("Spoke about the new role");
    await page.getByRole("button", { name: "Add this note" }).click();

    await expect(page.getByText("Call logged by you")).toBeVisible();
    await expect(page.getByText("Spoke about the new role")).toBeVisible();
  });

  test("saving an email does not look up a picture for the candidate", async () => {
    const { data, error } = await adminSupabase
      .from("candidates")
      .insert({
        first_name: "Nina",
        last_name: "North",
        email_jsonb: [{ email: "nina@example.com", type: "Work" }],
      })
      .select("avatar")
      .single();

    expect(error).toBeNull();
    expect(data?.avatar).toBeNull();
  });
});
