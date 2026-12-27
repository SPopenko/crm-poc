import { test, expect, adminSupabase } from "./fixtures";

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

test("user filters the list by a tag that sorts after the first ten", async ({
  page,
  isMobile,
  createCandidate,
  createStaff,
  menu,
}) => {
  test.skip(isMobile, "The filter rail is desktop only");

  const staff = await createStaff({
    email: "john@doe.com",
    first_name: "John",
    last_name: "Doe",
    password: "password",
  });
  const { data: tags, error } = await adminSupabase
    .from("tags")
    .insert(
      Array.from({ length: 25 }, (_, index) => ({
        name: `Tag ${String(index + 1).padStart(2, "0")}`,
        color: "#eddcd2",
      })),
    )
    .select("id, name");
  expect(error).toBeNull();
  const { id } = await createCandidate({
    first_name: "Ada",
    last_name: "Lovelace",
    staff_id: staff.id,
  });
  await createCandidate({
    first_name: "Grace",
    last_name: "Hopper",
    staff_id: staff.id,
  });
  const lastTag = tags!.find(({ name }) => name === "Tag 25")!;
  await adminSupabase
    .from("candidates")
    .update({ tags: [lastTag.id] })
    .eq("id", id);

  await page.goto("/");
  await page.getByLabel("Email").fill("john@doe.com");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("link", { name: "Candidates" })).toBeVisible();
  await menu.goToCandidates();
  await expect(page.getByText("Grace Hopper")).toBeVisible();

  await page.getByRole("button", { name: "Tag 25" }).click();

  await expect(page.getByText("Grace Hopper")).toBeHidden();
  await expect(page.getByText("Ada Lovelace")).toBeVisible();
});
