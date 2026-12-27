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

/** A candidate applying to a new vacancy, placed in the stage of this name */
const addApplication = async (
  staffId: number,
  stageName: string,
  {
    createUnit,
    createCandidate,
  }: {
    createUnit: (unit: {
      name: string;
      staffId: number;
    }) => Promise<{ id: number }>;
    createCandidate: (candidate: {
      first_name: string;
      last_name: string;
      staff_id: number;
    }) => Promise<{ id: number }>;
  },
) => {
  const unit = await createUnit({ name: "Smith Corp", staffId });
  const candidate = await createCandidate({
    first_name: "Jane",
    last_name: "Smith",
    staff_id: staffId,
  });
  const { data: stage } = await adminSupabase
    .from("pipeline_stages")
    .select("id, pipeline_id")
    .eq("name", stageName)
    .single();
  const { data: vacancy } = await adminSupabase
    .from("vacancies")
    .insert({
      title: "Backend Engineer",
      unit_id: unit.id,
      pipeline_id: stage!.pipeline_id,
      staff_id: staffId,
    })
    .select("id")
    .single();
  const { error } = await adminSupabase.from("applications").insert({
    vacancy_id: vacancy!.id,
    candidate_id: candidate.id,
    stage_id: stage!.id,
    staff_id: staffId,
  });
  if (error) throw new Error(error.message);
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

  test("a retried stage save creates the new stage once", async ({
    page,
    createStaff,
    createUnit,
    createCandidate,
  }) => {
    // The fixtures keep the pipeline between tests: remove what is added here
    const removeAddedStage = () =>
      adminSupabase
        .from("pipeline_stages")
        .delete()
        .eq("name", "Medical check");

    // Arrange
    const staff = await openSettings(page, createStaff);
    await page.getByRole("button", { name: "Add stage" }).click();
    await page
      .getByLabel("Name of stage 6", { exact: true })
      .fill("Medical check");
    await page.getByRole("button", { name: "Delete Tests" }).click();
    await addApplication(staff.id, "Tests", { createUnit, createCandidate });
    const save = page.getByRole("button", { name: "Save" });

    try {
      // Act: the deletion is refused, then the page is saved again
      await save.click({ timeout: 30_000 });
      await expect(
        page.getByRole("button", { name: "Delete Tests" }),
      ).toBeVisible({ timeout: 30_000 });
      await save.click({ timeout: 30_000 });
      // only the stages changed, so the configuration is not written
      await expect(page.getByText("Pipeline saved")).toBeVisible();

      // Assert
      const { data } = await adminSupabase
        .from("pipeline_stages")
        .select("id")
        .eq("name", "Medical check");
      expect(data).toHaveLength(1);
    } finally {
      await adminSupabase.from("applications").delete().not("id", "is", null);
      await removeAddedStage();
    }
  });
});
