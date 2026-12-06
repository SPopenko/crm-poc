import { expect, test } from "./fixtures";

test.describe("admin configuring pipelines per job type", () => {
  test.beforeEach(async ({ createSales }) => {
    await createSales({
      first_name: "John",
      last_name: "Doe",
      email: "john@doe.com",
      password: "password",
    });
  });

  test("creates a pipeline with 5 stages and assigns it to a new job type", async ({
    page,
    isMobile,
  }) => {
    // the mobile settings page has no pipeline tabs
    test.skip(isMobile, "Pipelines are configured on desktop");
    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("link", { name: "Candidates" })).toBeVisible();
    await page.goto("/#/settings");

    await page.getByRole("tab", { name: "Pipelines" }).click();
    await page.getByRole("button", { name: "New pipeline" }).click();
    await page.getByLabel("Pipeline name").fill("Volume hiring");
    await page.getByLabel("Name of stage 2").fill("Assessment");
    await page.getByRole("button", { name: "Save pipeline" }).click();
    await expect(
      page.getByRole("button", { name: /Volume hiring/ }),
    ).toContainText("5 stages");

    await page.getByRole("tab", { name: "Job types" }).click();
    await page.getByLabel("New job type").fill("Volume role");
    await page.getByRole("button", { name: "Add job type" }).click();
    const pipeline = page.getByLabel("Pipeline of Volume role");
    await expect(pipeline).toBeVisible();
    await pipeline.selectOption({ label: "Volume hiring" });
    await page.reload();
    await page.getByRole("tab", { name: "Job types" }).click();
    await expect(page.getByLabel("Pipeline of Volume role")).toHaveValue(/.+/);
    await expect(
      page.getByLabel("Pipeline of Volume role").locator("option:checked"),
    ).toHaveText("Volume hiring");
  });
});
