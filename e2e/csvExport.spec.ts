import { readFile } from "node:fs/promises";

import { adminSupabase, expect, test } from "./fixtures";

// one more than the API returns in a single request
const UNIT_COUNT = 1001;

test("a list export holds every record", async ({
  page,
  createSales,
  isMobile,
}) => {
  test.skip(isMobile, "Export is a desktop feature");
  const sales = await createSales({
    first_name: "John",
    last_name: "Doe",
    email: "john@doe.com",
    password: "password",
  });
  const { error } = await adminSupabase.from("companies").insert(
    Array.from({ length: UNIT_COUNT }, (_, index) => ({
      name: `Unit ${index}`,
      sales_id: sales.id,
    })),
  );
  expect(error).toBeNull();

  await page.goto("/");
  await page.getByLabel("Email").fill("john@doe.com");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeHidden();
  await page.goto("/#/companies");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export" }).click();
  const csv = await readFile(await (await download).path(), "utf8");

  // the header, then one line per unit
  expect(csv.trim().split("\n")).toHaveLength(UNIT_COUNT + 1);
});
