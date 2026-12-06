import { createClient } from "@supabase/supabase-js";

import { test, expect } from "./fixtures";

const adminSupabase = createClient(
  process.env.VITE_SUPABASE_URL ?? "http://127.0.0.1:54341",
  process.env.SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

test("recruiter searches the talent pool and adds candidates to a job", async ({
  page,
  isMobile,
  createContact,
  createCompany,
  createSales,
  menu,
}) => {
  test.skip(isMobile, "Bulk actions are only available on desktop");

  const sales = await createSales({
    email: "rita@doe.com",
    first_name: "Rita",
    last_name: "Recruiter",
    password: "password",
  });
  const company = await createCompany({ name: "Acme", salesId: sales.id });
  for (const [first_name, last_name] of [
    ["Ada", "Lovelace"],
    ["Grace", "Hopper"],
    ["Alan", "Turing"],
  ]) {
    await createContact({ first_name, last_name, sales_id: sales.id });
  }
  const { data: jobType } = await adminSupabase
    .from("job_types")
    .select("id, pipeline_id")
    .limit(1)
    .single();
  const { error } = await adminSupabase.from("jobs").insert({
    title: "Backend engineer",
    company_id: company.id,
    job_type_id: jobType!.id,
    pipeline_id: jobType!.pipeline_id,
    sales_id: sales.id,
  });
  expect(error).toBeNull();

  await page.goto("/");
  await page.getByLabel("Email").fill("rita@doe.com");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("link", { name: "Candidates" })).toBeVisible();

  await menu.goToContacts();
  await expect(page.getByText("Ada Lovelace")).toBeVisible();

  // full-text search narrows the list
  await page.getByPlaceholder(/Search candidates/).fill("hopper");
  await expect(page.getByText("Ada Lovelace")).toBeHidden();
  await expect(page.getByText("Grace Hopper")).toBeVisible();
  await page.getByPlaceholder(/Search candidates/).clear();
  await expect(page.getByText("Ada Lovelace")).toBeVisible();

  // select everyone and add them to the job
  await page.getByRole("checkbox").nth(1).click();
  await page.getByRole("button", { name: /select all/i }).click();
  await page.getByRole("button", { name: "Add to job" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Backend engineer/ })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "3 candidates added to Backend engineer",
  );
  await page.getByRole("button", { name: "Close" }).last().click();

  await expect
    .poll(async () => {
      const { count } = await adminSupabase
        .from("applications")
        .select("id", { count: "exact", head: true });
      return count;
    })
    .toBe(3);
});
