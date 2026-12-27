import { expect, test } from "./fixtures";

test.describe("global search", () => {
  test.beforeEach(async ({ createStaff, createCandidate }) => {
    const staff = await createStaff({
      first_name: "John",
      last_name: "Doe",
      email: "john@doe.com",
      password: "password",
    });

    // The candidate is created before its notes, so every note is newer
    await createCandidate({
      first_name: "Zebulon",
      last_name: "Durand",
      staff_id: staff.id,
      notes: Array.from({ length: 12 }, (_, index) => ({
        text: `Called Zebulon about the renewal (${index + 1})`,
      })),
    });
  });

  test("finds an old candidate despite many newer notes mentioning them", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Latest Activity")).toBeVisible();

    await page.getByRole("button", { name: "Search", exact: true }).click();
    await page
      .getByPlaceholder(
        "Search candidates, vacancies, units, tasks and notes...",
      )
      .fill("zebulon");

    const candidates = page.getByRole("group", { name: "Candidates" });
    await expect(candidates.getByRole("option")).toHaveCount(1);
    await expect(candidates.getByRole("option")).toContainText(
      "Zebulon Durand",
    );

    // 3 notes, then the rest of the 10 fetched once expanded
    const notes = page.getByRole("group", { name: "Candidate notes" });
    await expect(notes.getByRole("option")).toHaveCount(4);
    await notes.getByRole("option", { name: "Show more" }).click();
    await expect(notes.getByRole("option")).toHaveCount(10);
  });
});
