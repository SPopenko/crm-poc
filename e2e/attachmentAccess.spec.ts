import { adminSupabase, expect, test } from "./fixtures";

test.describe("attached files", () => {
  test("open for a signed-in user only", async ({
    page,
    isMobile,
    menu,
    createSales,
    createContact,
  }) => {
    test.skip(isMobile, "Access rules do not depend on the screen size");
    const sales = await createSales({
      first_name: "John",
      last_name: "Doe",
      email: "john@doe.com",
      password: "password",
    });
    const contact = await createContact({
      first_name: "Ricky",
      last_name: "Rice",
      sales_id: sales.id,
    });
    const name = `0.${Date.now()}.txt`;
    const bucket = adminSupabase.storage.from("attachments");
    await bucket.upload(name, "resume content", { contentType: "text/plain" });
    const { publicUrl } = bucket.getPublicUrl(name).data;
    await adminSupabase
      .from("contacts")
      .update({ resume: { title: "cv.txt", path: name, src: publicUrl } })
      .eq("id", contact.id);

    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await menu.goToContacts();
    await page.getByText("Ricky Rice").click();

    const link = page.getByRole("link", { name: "cv.txt" }).first();
    await expect(link).toHaveAttribute("href", /\/object\/sign\/.*token=/);
    const signedUrl = (await link.getAttribute("href"))!;

    expect(await (await page.request.get(signedUrl)).text()).toBe(
      "resume content",
    );
    expect((await page.request.get(publicUrl)).ok()).toBe(false);

    // Saving the record must not store the expiring link
    await page.getByRole("link", { name: /edit/i }).first().click();
    await page.getByLabel("Civilian job").fill("Designer");
    await page.getByLabel("Date of birth").fill("1990-05-17"); // required
    await page.getByRole("combobox", { name: "Citizenship" }).click(); // required
    await page.getByRole("option").first().click();
    await page.getByRole("button", { name: "Save" }).click();
    await page.mouse.move(0, 0); // a hovered undo toast never expires
    await expect(link).toBeVisible();
    // Edits are saved after the undo delay
    await expect
      .poll(
        async () =>
          (
            await adminSupabase
              .from("contacts")
              .select("civilian_job, resume")
              .eq("id", contact.id)
              .single()
          ).data,
        { timeout: 15000 },
      )
      .toMatchObject({ civilian_job: "Designer", resume: { src: publicUrl } });
  });
});
