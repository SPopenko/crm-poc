import { adminSupabase, expect, test } from "./fixtures";

test.describe("duplicate candidates", () => {
  test("merging from the record keeps the merged-away ID searchable", async ({
    page,
    isMobile,
    createSales,
    createContact,
  }) => {
    test.skip(isMobile, "Merging is a desktop action");
    const sales = await createSales({
      first_name: "Rita",
      last_name: "Recruiter",
      email: "rita@agency.test",
      password: "password",
    });
    await createContact({
      first_name: "Ada",
      last_name: "Lovelace",
      sales_id: sales.id,
    });
    const duplicate = await createContact({
      first_name: "Ada",
      last_name: "Lovelace-King",
      sales_id: sales.id,
    });
    const { data: duplicateRow } = await adminSupabase
      .from("contacts")
      .select("candidate_code")
      .eq("id", duplicate.id)
      .single();
    const mergedAwayCode = duplicateRow!.candidate_code as string;
    expect(mergedAwayCode).toMatch(/^(UA-\d{6}-\d|FN-\d{6}-[A-Z])$/);

    await page.goto("/");
    await page.getByLabel("Email").fill("rita@agency.test");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("link", { name: "Candidates" })).toBeVisible();

    await page.goto(`/#/contacts/${duplicate.id}/show`);
    await page.getByRole("button", { name: "Merge with a duplicate" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("combobox").click();
    await page.keyboard.type("Ada Lovelace");
    // The option list re-renders while the search results arrive: retry the click
    await expect(async () => {
      await page
        .getByRole("option", { name: /Ada Lovelace(?!-King)/ })
        .click({ timeout: 1000 });
    }).toPass();
    await expect(dialog.getByText(/stays as an alias/)).toContainText(
      mergedAwayCode,
    );
    await dialog.getByRole("button", { name: "Merge", exact: true }).click();
    await expect(page.getByText("Contacts merged successfully")).toBeVisible();

    const { count } = await adminSupabase
      .from("contacts")
      .select("id", { count: "exact", head: true })
      .eq("id", duplicate.id);
    expect(count).toBe(0);

    // The old ID still finds the record that was kept
    await page.goto("/#/contacts");
    await page.getByPlaceholder(/Search name, ID/).fill(mergedAwayCode);
    await expect(page.getByText("Ada Lovelace")).toBeVisible();
  });
});
