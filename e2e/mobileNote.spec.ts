import { adminSupabase, expect, test } from "./fixtures";

test.describe("notes from the mobile menu", () => {
  test("adding a note keeps the candidate status", async ({
    page,
    isMobile,
    createStaff,
    createCandidate,
  }) => {
    test.skip(!isMobile, "The create menu is part of the mobile navigation");
    const staff = await createStaff({
      first_name: "Rita",
      last_name: "Recruiter",
      email: "rita@agency.test",
      password: "password",
    });
    const candidate = await createCandidate({
      first_name: "Ada",
      last_name: "Lovelace",
      staff_id: staff.id,
    });
    const { error } = await adminSupabase
      .from("candidates")
      .update({ status: "open-to-offers" })
      .eq("id", candidate.id);
    expect(error).toBeNull();

    await page.goto("/");
    await page.getByLabel("Email").fill("rita@agency.test");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("link", { name: "Candidates" })).toBeVisible();

    await page.getByRole("button", { name: "Create", exact: true }).click();
    await page.getByRole("menuitem", { name: "Note" }).click();
    await page.getByPlaceholder("Add a note").fill("Met at the fair");
    await page.getByRole("combobox").click();
    await page.getByRole("option", { name: /Ada Lovelace/ }).click();
    const candidateUpdated = page.waitForResponse(
      (response) =>
        response.request().method() === "PATCH" &&
        response.url().includes("/rest/v1/candidates"),
    );
    await page.getByRole("button", { name: "Save" }).click();
    expect((await candidateUpdated).ok()).toBe(true);

    const { data } = await adminSupabase
      .from("candidates")
      .select("status")
      .eq("id", candidate.id)
      .single();
    expect(data!.status).toBe("open-to-offers");
  });
});
