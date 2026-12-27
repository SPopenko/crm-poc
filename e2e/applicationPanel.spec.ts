import { createClient } from "@supabase/supabase-js";
import { expect, test } from "./fixtures";

const admin = createClient(
  process.env.VITE_SUPABASE_URL ?? "http://127.0.0.1:54341",
  process.env.SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

const insert = async <T>(table: string, row: object): Promise<T> => {
  const { data, error } = await admin.from(table).insert(row).select().single();
  if (error) throw new Error(`${table}: ${error.message}`);
  return data as T;
};

test.describe("application panel", () => {
  let vacancyId: number;
  let applicationId: number;

  test.beforeEach(async ({ createStaff }) => {
    const staff = await createStaff({
      first_name: "John",
      last_name: "Doe",
      email: "john@doe.com",
      password: "password",
    });
    const { data: pipeline } = await admin
      .from("pipelines")
      .select("id")
      .eq("is_default", true)
      .single();
    const { data: stage } = await admin
      .from("pipeline_stages")
      .select("id")
      .eq("pipeline_id", pipeline!.id)
      .eq("kind", "interview")
      .single();
    const unit = await insert<{ id: number }>("units", {
      name: "Acme",
      staff_id: staff.id,
    });
    const candidate = await insert<{ id: number }>("candidates", {
      first_name: "Ada",
      last_name: "Lovelace",
      staff_id: staff.id,
    });
    const vacancy = await insert<{ id: number }>("vacancies", {
      title: "Senior Frontend Engineer",
      unit_id: unit.id,
      pipeline_id: pipeline!.id,
      staff_id: staff.id,
    });
    vacancyId = vacancy.id;
    const application = await insert<{ id: number }>("applications", {
      vacancy_id: vacancy.id,
      candidate_id: candidate.id,
      stage_id: stage!.id,
      staff_id: staff.id,
    });
    applicationId = application.id;
  });

  for (const meanwhile of ["closed", "reassigned"] as const) {
    test(`a refused save keeps the person signed in when the vacancy was ${meanwhile}`, async ({
      page,
      isMobile,
      createStaff,
    }) => {
      test.skip(isMobile, "The mobile app has no vacancy pages");
      await page.goto("/");
      await page.getByLabel("Email").fill("john@doe.com");
      await page.getByLabel("Password").fill("password");
      await page.getByRole("button", { name: "Sign in" }).click();
      await expect(page.getByLabel("Email")).toBeHidden();
      await page.goto(
        `/#/vacancies/${vacancyId}/show?application=${applicationId}`,
      );
      await page.getByRole("button", { name: "Schedule interview" }).click();
      await page.getByLabel("Notes").fill("Bring the signed form");

      let change: object = { status: "filled" };
      if (meanwhile === "reassigned") {
        const other = await createStaff({
          first_name: "Rita",
          last_name: "Recruiter",
          email: "rita@doe.com",
          password: "password",
        });
        change = { staff_id: other.id };
      }
      const { error } = await admin
        .from("vacancies")
        .update(change)
        .eq("id", vacancyId);
      expect(error).toBeNull();

      const dialog = page.getByRole("dialog").last();
      await dialog.getByRole("button", { name: "Schedule" }).click();

      await expect(
        page.getByText("You are not allowed to do this"),
      ).toBeVisible();
      await expect(dialog.getByLabel("Notes")).toHaveValue(
        "Bring the signed form",
      );
      await expect(page).toHaveURL(/application=/);
      await expect(page.getByLabel("Password")).toBeHidden();
    });
  }

  test("schedule an interview from the panel", async ({ page, isMobile }) => {
    test.skip(isMobile, "The mobile app has no vacancy pages");
    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();

    // wait for the signed-in app before navigating by URL
    await expect(page.getByLabel("Email")).toBeHidden();

    await page.goto(
      `/#/vacancies/${vacancyId}/show?application=${applicationId}`,
    );
    await expect(
      page.getByRole("link", { name: "Ada Lovelace" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Schedule interview" }).click();
    await page.getByLabel("Notes").fill("Bring the signed form");
    await page
      .getByRole("dialog")
      .last()
      .getByRole("button", { name: "Schedule" })
      .click();

    await expect(page.getByText("Scheduled", { exact: true })).toBeVisible();

    await page.goBack();
    await expect(page).not.toHaveURL(/application=/);
  });

  test("reschedule and cancel an upcoming interview", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The mobile app has no vacancy pages");
    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByLabel("Email")).toBeHidden();
    await page.goto(
      `/#/vacancies/${vacancyId}/show?application=${applicationId}`,
    );

    await page.getByRole("button", { name: "Schedule interview" }).click();
    await page
      .getByRole("dialog")
      .last()
      .getByRole("button", { name: "Schedule" })
      .click();
    const task = async () =>
      (
        await admin
          .from("tasks")
          .select("due_date, done_date")
          .eq("application_id", applicationId)
          .single()
      ).data!;

    await page.getByRole("button", { name: "Reschedule" }).click();
    const dialog = page.getByRole("dialog").last();
    await dialog.getByLabel("Date").fill("2099-05-04");
    await dialog.getByLabel("Time").fill("15:45");
    await dialog.getByRole("button", { name: "Reschedule" }).click();

    await expect(page.getByText("Interview rescheduled")).toBeVisible();
    await expect
      .poll(async () => new Date((await task()).due_date).getFullYear())
      .toBe(2099);

    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await page
      .getByRole("dialog")
      .last()
      .getByRole("button", { name: "Cancel interview" })
      .click();

    await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
    await expect.poll(async () => (await task()).done_date).not.toBeNull();
  });
});
