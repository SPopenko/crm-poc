import type { Page } from "@playwright/test";

import { adminSupabase, expect, test } from "./fixtures";

const STORED_URL = /\/storage\/v1\/object\/public\/attachments\//;

const createPicture = async (page: Page) => {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 600;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#336699";
    context.fillRect(0, 0, 600, 600);
    return canvas.toDataURL("image/png");
  });
  return {
    name: "me.png",
    mimeType: "image/png",
    buffer: Buffer.from(dataUrl.split(",")[1], "base64"),
  };
};

const readStaff = async (id: number) =>
  (
    await adminSupabase
      .from("staff")
      .select("first_name, last_name, avatar")
      .eq("id", id)
      .single()
  ).data;

// Sign-in copies the names from the auth metadata onto the staff record, so
// they have to be there too, as they are for an invited person
const nameAccount = async (userId: string) =>
  adminSupabase.auth.admin.updateUserById(userId, {
    user_metadata: { first_name: john.first_name, last_name: john.last_name },
  });

const signIn = async (page: Page) => {
  await page.goto("/");
  await page.getByLabel("Email").fill("john@doe.com");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Sign in" }).click();
};

const uploadPicture = async (page: Page) => {
  await page.getByRole("button", { name: "Change", exact: true }).click();
  await page
    .getByRole("dialog")
    .locator('input[type="file"]')
    .setInputFiles(await createPicture(page));
  await expect(page.locator(".cropper-crop-box")).toBeVisible();
  await page.getByRole("button", { name: "Update Image" }).click();
};

const john = {
  first_name: "John",
  last_name: "Doe",
  email: "john@doe.com",
  password: "password",
};

test("profile picture and name show in the header at once", async ({
  page,
  isMobile,
  createStaff,
}) => {
  test.skip(isMobile, "The mobile layout has no header menu");
  const staff = await createStaff(john);
  await nameAccount(staff.user_id);
  await signIn(page);
  const userMenu = page.getByRole("button", { name: "Profile", exact: true });
  const headerPicture = userMenu.locator("img");
  await userMenu.click();
  await page.getByRole("menuitem", { name: "Profile" }).click();

  await uploadPicture(page);

  await expect(headerPicture).toHaveAttribute("src", /\/object\/sign\//);
  await expect
    .poll(async () => (await readStaff(staff.id))?.avatar?.src)
    .toMatch(STORED_URL);
  const { path } = (await readStaff(staff.id))!.avatar;
  const fileExists = async () =>
    (await adminSupabase.storage.from("attachments").exists(path)).data;
  expect(await fileExists()).toBe(true);

  await page.getByRole("button", { name: "Change", exact: true }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect.poll(async () => (await readStaff(staff.id))?.avatar).toBeNull();
  await expect.poll(fileExists).toBe(false);
  await page.reload();
  await expect(userMenu).toContainText("J");
  await expect(headerPicture).toHaveCount(0);

  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("First name").fill("Zoe");
  await page.getByRole("button", { name: "Save" }).click();

  // The fallback initial follows the name
  await expect(userMenu).toContainText("Z");
  await userMenu.click();
  await expect(page.getByRole("menu")).toContainText("Zoe Doe");
});

test("a name saved on the mobile settings page keeps the picture", async ({
  page,
  isMobile,
  createStaff,
}) => {
  test.skip(!isMobile, "The settings page of the mobile layout");
  const staff = await createStaff(john);
  await nameAccount(staff.user_id);
  await signIn(page);
  await page.getByRole("link", { name: "Settings" }).click();

  await uploadPicture(page);
  await expect
    .poll(async () => (await readStaff(staff.id))?.avatar?.src)
    .toMatch(STORED_URL);
  const { avatar } = (await readStaff(staff.id))!;

  await page.getByText("First name").click();
  await page.locator("input:focus").fill("Zoe");
  await page.keyboard.press("Enter");

  await expect
    .poll(() => readStaff(staff.id))
    .toEqual({ first_name: "Zoe", last_name: "Doe", avatar });
});
