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

test("recruiter combines the search with the Location filter", async ({
  page,
  isMobile,
  createCandidate,
  createStaff,
  menu,
}) => {
  test.skip(isMobile, "The list search and filter rail are desktop only");

  const staff = await createStaff({
    email: "rita@doe.com",
    first_name: "Rita",
    last_name: "Recruiter",
    password: "password",
  });
  for (const [first_name, last_name, city] of [
    ["Ada", "Welder", "New York"],
    ["Grace", "Welder", "York"],
    ["Alan", "Cook", "New York"],
  ]) {
    const { id } = await createCandidate({
      first_name,
      last_name,
      staff_id: staff.id,
    });
    await adminSupabase.from("candidates").update({ city }).eq("id", id);
  }

  await page.goto("/");
  await page.getByLabel("Email").fill("rita@doe.com");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("link", { name: "Candidates" })).toBeVisible();
  await menu.goToCandidates();

  await page.getByPlaceholder(/Search name, ID/).fill("welder");
  await expect(page.getByText("Alan Cook")).toBeHidden();
  await expect(page.getByText("Grace Welder")).toBeVisible();

  await page.getByPlaceholder("City or country").fill("new york");

  await expect(page.getByText("Grace Welder")).toBeHidden();
  await expect(page.getByText("Ada Welder")).toBeVisible();
});

// Database function only, no browser: one project is enough
test("the candidates search finds notes, former IDs and applicant references", async ({
  isMobile,
  createCandidate,
  createStaff,
}) => {
  test.skip(isMobile, "No user interface involved");
  const staff = await createStaff({
    email: "rita@doe.com",
    first_name: "Rita",
    last_name: "Recruiter",
    password: "password",
  });
  const { id } = await createCandidate({
    first_name: "Ada",
    last_name: "Lovelace",
    staff_id: staff.id,
    notes: [{ text: "Mentored a team on terraform" }],
  });
  await createCandidate({
    first_name: "Grace",
    last_name: "Hopper",
    staff_id: staff.id,
  });
  const updated = await adminSupabase
    .from("candidates")
    .update({ intake: { reference: "A-7F3K9" } })
    .eq("id", id)
    .select("candidate_code")
    .single();
  expect(updated.error).toBeNull();
  const alias = await adminSupabase
    .from("candidate_id_aliases")
    .insert({ alias_code: "FN-000318-L", candidate_id: id });
  expect(alias.error).toBeNull();

  const search = async (query: string) => {
    const { data, error } = await adminSupabase.rpc("search_candidates", {
      query,
    });
    expect(error).toBeNull();
    return data!.map((candidate: { id: number }) => candidate.id);
  };

  for (const query of [
    "terraform",
    "FN-000318-L",
    "000318",
    updated.data!.candidate_code.slice(0, -2),
    " a-7f3k9",
  ]) {
    expect(await search(query), query).toEqual([id]);
  }
  for (const query of ["in.progress", "eq.driver", "not.x"]) {
    expect(await search(` ${query}`), query).toEqual([]);
  }
});

test("Select all covers more records than one request returns", async ({
  page,
  isMobile,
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
  // the API returns at most 1000 rows per request
  const { error } = await adminSupabase.from("candidates").insert(
    Array.from({ length: 1005 }, (_, index) => ({
      first_name: "Nurse",
      last_name: `Number ${index + 1}`,
      staff_id: staff.id,
    })),
  );
  expect(error).toBeNull();

  await page.goto("/");
  await page.getByLabel("Email").fill("rita@doe.com");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("link", { name: "Candidates" })).toBeVisible();
  await menu.goToCandidates();

  await page.getByPlaceholder(/Search name, ID/).fill("nurse");
  await page.getByRole("checkbox").nth(1).click();
  await page.getByRole("button", { name: /select all/i }).click();

  await expect(page.getByText("1005 items selected")).toBeVisible();
});
