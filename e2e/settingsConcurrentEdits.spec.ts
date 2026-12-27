import type { Page } from "@playwright/test";

import { adminSupabase, expect, test } from "./fixtures";
import { inputWithValue } from "./inputWithValue";

type CreateStaff = (staff: {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  administrator: boolean;
}) => Promise<{ id: number }>;

const openSettings = async (page: Page, createStaff: CreateStaff) => {
  const staff = await createStaff({
    first_name: "John",
    last_name: "Doe",
    email: "john@doe.com",
    password: "password",
    administrator: true,
  });
  // The fixtures empty the singleton configuration row that a real database has
  await adminSupabase.from("configuration").insert({ id: 1, config: {} });
  await page.goto("/");
  await page.getByLabel("Email").fill("john@doe.com");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("link", { name: "Vacancies" })).toBeVisible();
  await page.goto("/#/settings");
  return staff;
};

test.describe("settings: concurrent edits", () => {
  test.skip(({ isMobile }) => isMobile, "Settings lists are edited on desktop");

  test("a save over settings changed elsewhere is refused", async ({
    page,
    createStaff,
  }) => {
    // Arrange
    await openSettings(page, createStaff);
    await (
      await inputWithValue(page, "Requirements not met")
    ).fill("Skills mismatch");
    const elsewhere = { candidateSources: [{ value: "fair", label: "Fair" }] };
    await adminSupabase
      .from("configuration")
      .update({ config: elsewhere })
      .eq("id", 1);

    // Act
    await page.getByRole("button", { name: "Save" }).click({ timeout: 30_000 });

    // Assert
    await expect(
      page.getByText("The settings were changed elsewhere", { exact: false }),
    ).toBeVisible();
    await inputWithValue(page, "Fair");
    await inputWithValue(page, "Requirements not met");
    const { data } = await adminSupabase
      .from("configuration")
      .select("config")
      .eq("id", 1)
      .single();
    expect(data?.config).toEqual(elsewhere);
  });
});
