import { createClient } from "@supabase/supabase-js";

import { test, expect } from "./fixtures";

const adminSupabase = createClient(
  process.env.VITE_SUPABASE_URL ?? "http://127.0.0.1:54341",
  process.env.SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

test("recruiter searches the talent pool and adds candidates to a vacancy", async ({
  page,
  isMobile,
  createCandidate,
  createUnit,
  createStaff,
  menu,
}) => {
  test.skip(isMobile, "Bulk actions are only available on desktop");

  const staff = await createStaff({
    email: "rita@doe.com",
    first_name: "Rita",
    last_name: "Recruiter",
    password: "password",
  });
  const unit = await createUnit({ name: "Acme", staffId: staff.id });
  for (const [first_name, last_name] of [
    ["Ada", "Lovelace"],
    ["Grace", "Hopper"],
    ["Alan", "Turing"],
  ]) {
    await createCandidate({ first_name, last_name, staff_id: staff.id });
  }
  const { data: pipeline } = await adminSupabase
    .from("pipelines")
    .select("id")
    .eq("is_default", true)
    .single();
  const { error } = await adminSupabase.from("vacancies").insert({
    title: "Backend engineer",
    unit_id: unit.id,
    pipeline_id: pipeline!.id,
    staff_id: staff.id,
  });
  expect(error).toBeNull();

  await page.goto("/");
  await page.getByLabel("Email").fill("rita@doe.com");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("link", { name: "Candidates" })).toBeVisible();

  await menu.goToCandidates();
  await expect(page.getByText("Ada Lovelace")).toBeVisible();

  // full-text search narrows the list
  await page.getByPlaceholder(/Search name, ID/).fill("hopper");
  await expect(page.getByText("Ada Lovelace")).toBeHidden();
  await expect(page.getByText("Grace Hopper")).toBeVisible();
  await page.getByPlaceholder(/Search name, ID/).clear();
  await expect(page.getByText("Ada Lovelace")).toBeVisible();

  // select everyone and add them to the vacancy
  await page.getByRole("checkbox").nth(1).click();
  await page.getByRole("button", { name: /select all/i }).click();
  await page.getByRole("button", { name: "Add to vacancy" }).click();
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
