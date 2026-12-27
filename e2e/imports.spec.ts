import { readFile } from "node:fs/promises";

import { adminSupabase, expect, test } from "./fixtures";

const CSV = [
  "first_name,last_name,title,unit,email_work",
  "Olena,Importova,Driver,North Unit,olena.import@example.com",
  "Marta,Importova,Welder,North Unit,marta.import@example.com",
].join("\n");

// The user with this email exists, so the import reuses the account.
const JSON_FILE = JSON.stringify({
  staff: [
    { id: 1, first_name: "John", last_name: "Doe", email: "john@doe.com" },
  ],
  units: [{ id: 10, name: "Json Unit" }],
  candidates: [
    { id: 100, first_name: "Ivan", last_name: "Jsonov", unit_id: 10 },
  ],
  notes: [
    {
      id: 1,
      candidate_id: 100,
      staff_id: 1,
      text: "Imported note",
      date: "2026-04-10T09:00:00.000Z",
    },
  ],
  tasks: [
    {
      id: 1,
      candidate_id: 100,
      staff_id: 1,
      text: "Imported task",
      due_date: "2026-04-11T09:00:00.000Z",
    },
  ],
});

test.describe("imports", () => {
  test.beforeEach(async ({ page, createStaff, isMobile }) => {
    test.skip(isMobile, "Imports are desktop features");
    await createStaff({
      first_name: "John",
      last_name: "Doe",
      email: "john@doe.com",
      password: "password",
    });
    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveTitle(/Recruiting CRM/);
    await expect(page.getByRole("button", { name: "Sign in" })).toBeHidden();
  });

  test("imports candidates from a CSV file", async ({ page }) => {
    await page.goto("/#/candidates");
    await page.getByRole("button", { name: "Import CSV" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.locator('input[type="file"]').setInputFiles({
      name: "candidates.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(CSV),
    });
    await dialog.getByRole("button", { name: "Start" }).click();

    await expect(
      page.getByText(/Imported 2 records, with 0 errors/),
    ).toBeVisible();
    await page.goto("/#/candidates");
    await expect(page.getByText("Olena Importova")).toBeVisible();
    await expect(page.getByText("Marta Importova")).toBeVisible();

    // the `unit` column names the employer: it creates no Unit
    const { data: candidates } = await adminSupabase
      .from("candidates")
      .select("current_company")
      .eq("last_name", "Importova");
    expect(candidates).toEqual([
      { current_company: "North Unit" },
      { current_company: "North Unit" },
    ]);
    const { data: units } = await adminSupabase.from("units").select("name");
    expect(units).toEqual([]);
  });

  test("imports a unit CSV row and reports an unknown unit type", async ({
    page,
  }) => {
    await page.goto("/#/units");
    await page.getByRole("button", { name: "Import CSV" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.locator('input[type="file"]').setInputFiles({
      name: "units.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        [
          "name,unit_type,region,notes",
          "Unit 101,Field unit,Kyiv,Reachable on weekdays",
          "Unit 207,Depot,Lviv,",
        ].join("\n"),
      ),
    });
    await dialog.getByRole("button", { name: "Start" }).click();

    await expect(
      page.getByText(/Imported 1 records, with 1 errors/),
    ).toBeVisible();
    await expect(
      page.getByText(/Row 3: Unknown unit type "Depot"/),
    ).toBeVisible();
    const { data: units } = await adminSupabase
      .from("units")
      .select("name, unit_type, region, notes");
    expect(units).toEqual([
      {
        name: "Unit 101",
        unit_type: "field-unit",
        region: "Kyiv",
        notes: "Reachable on weekdays",
      },
    ]);
  });

  test("imports an exported candidate with two mobile phones", async ({
    page,
    createCandidate,
  }) => {
    const phones = [
      { number: "+380501111111", type: "Mobile" },
      { number: "0672222222", type: "Mobile" },
    ];
    const { data: staff } = await adminSupabase
      .from("staff")
      .select("id")
      .single();
    const candidate = await createCandidate({
      first_name: "Olha",
      last_name: "Roundtrip",
      staff_id: staff!.id,
    });
    const { error } = await adminSupabase
      .from("candidates")
      .update({ phone_jsonb: phones })
      .eq("id", candidate.id);
    expect(error).toBeNull();

    await page.goto("/#/candidates");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export" }).click();
    const file = await (await download).path();

    await page.getByRole("button", { name: "Import CSV" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.locator('input[type="file"]').setInputFiles({
      name: "candidates.csv",
      mimeType: "text/csv",
      buffer: await readFile(file),
    });
    await dialog.getByRole("button", { name: "Start" }).click();

    await expect(
      page.getByText(/Imported 1 records, with 0 errors/),
    ).toBeVisible();
    const { data } = await adminSupabase
      .from("candidates")
      .select("phone_jsonb")
      .eq("last_name", "Roundtrip");
    expect(data?.map((row) => row.phone_jsonb)).toEqual([phones, phones]);
  });

  test("imports units, candidates, notes and tasks from a JSON file", async ({
    page,
  }) => {
    await page.goto("/#/import");
    await page.locator('input[type="file"]').setInputFiles({
      name: "import.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON_FILE),
    });
    await page.getByRole("button", { name: "Import", exact: true }).click();

    await expect(
      page.getByText("All records were imported successfully."),
    ).toBeVisible();
    const { data: candidate } = await adminSupabase
      .from("candidates")
      .select("current_company")
      .eq("last_name", "Jsonov")
      .single();
    expect(candidate?.current_company).toBe("Json Unit");
    await page.goto("/#/candidates");
    await page.getByText("Ivan Jsonov").click();
    await expect(page.getByText("Imported note")).toBeVisible();
    await expect(page.getByText("Imported task")).toBeVisible();
  });
});
