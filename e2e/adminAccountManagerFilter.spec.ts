import { expect, test } from "./fixtures";

test.describe("admin filtering by account manager", () => {
  test.beforeEach(async ({ createStaff, createUnit, createCandidate }) => {
    const admin = await createStaff({
      administrator: true,
      email: "john@doe.com",
      first_name: "John",
      last_name: "Doe",
      password: "password",
    });

    const teammate = await createStaff({
      email: "marie@curie.com",
      first_name: "Marie",
      last_name: "Curie",
      password: "password",
    });

    const unit = await createUnit({
      name: "Smith Corp",
      staffId: admin.id,
    });

    await createCandidate({
      unit_id: unit.id,
      first_name: "Ada",
      last_name: "Lovelace",
      staff_id: admin.id,
      title: "CTO",
    });

    await createCandidate({
      unit_id: unit.id,
      first_name: "Grace",
      last_name: "Hopper",
      staff_id: teammate.id,
      title: "Rear Admiral",
    });
  });

  test("admin narrows the candidate list down to a teammate's candidates", async ({
    page,
    isMobile,
    menu,
  }) => {
    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();

    await menu.goToCandidates();
    await expect(page.getByText("Ada Lovelace")).toBeVisible();
    await expect(page.getByText("Grace Hopper")).toBeVisible();

    if (isMobile) {
      await page.getByRole("button", { name: "Add filter" }).click();
    }
    await page.getByRole("button", { name: "Marie Curie" }).click();
    if (isMobile) {
      await page.getByRole("button", { name: "Confirm" }).click();
    }

    await expect(page.getByText("Grace Hopper")).toBeVisible();
    await expect(page.getByText("Ada Lovelace")).toBeHidden();

    if (isMobile) {
      await page.getByRole("button", { name: "Add filter" }).click();
    }
    await page.getByRole("button", { name: "Marie Curie" }).click();
    if (isMobile) {
      await page.getByRole("button", { name: "Confirm" }).click();
    }

    await expect(page.getByText("Ada Lovelace")).toBeVisible();
    await expect(page.getByText("Grace Hopper")).toBeVisible();
  });

  test("a non-admin user gets no account manager list", async ({
    page,
    isMobile,
    menu,
  }) => {
    await page.goto("/");
    await page.getByLabel("Email").fill("marie@curie.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();

    await menu.goToCandidates();
    await expect(page.getByText("Grace Hopper")).toBeVisible();

    if (isMobile) {
      await page.getByRole("button", { name: "Add filter" }).click();
    }
    await expect(
      page.getByRole("button", { name: "Me", exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "John Doe" })).toBeHidden();
  });
});
