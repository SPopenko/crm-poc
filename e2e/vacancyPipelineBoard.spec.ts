import { createClient } from "@supabase/supabase-js";

import { expect, test } from "./fixtures";

// Recruiting records the shared fixtures don't create yet (the board only needs
// a vacancy and two applications on the seeded default pipeline).
const adminSupabase = createClient(
  process.env.VITE_SUPABASE_URL ?? "http://127.0.0.1:54341",
  process.env.SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

const single = async <T>(
  query: PromiseLike<{ data: T | null; error: { message: string } | null }>,
): Promise<T> => {
  const { data, error } = await query;
  if (error || data == null) {
    throw new Error(`Failed to set up the vacancy board: ${error?.message}`);
  }
  return data;
};

test.describe("vacancy pipeline board", () => {
  let vacancyId: number;

  test.beforeEach(async ({ createStaff, createUnit, createCandidate }) => {
    const staff = await createStaff({
      first_name: "John",
      last_name: "Doe",
      email: "john@doe.com",
      password: "password",
    });
    const unit = await createUnit({
      name: "Lumora Software",
      staffId: staff.id,
    });
    const ada = await createCandidate({
      first_name: "Ada",
      last_name: "Lovelace",
      title: "Frontend engineer",
      staff_id: staff.id,
    });
    const alan = await createCandidate({
      first_name: "Alan",
      last_name: "Turing",
      title: "Backend engineer",
      staff_id: staff.id,
    });
    const pipeline = await single(
      adminSupabase
        .from("pipelines")
        .select("id")
        .eq("is_default", true)
        .single<{ id: number }>(),
    );
    const firstStage = await single(
      adminSupabase
        .from("pipeline_stages")
        .select("id")
        .eq("pipeline_id", pipeline.id)
        .order("position")
        .limit(1)
        .single<{ id: number }>(),
    );
    const vacancy = await single(
      adminSupabase
        .from("vacancies")
        .insert({
          title: "Senior Frontend Engineer",
          unit_id: unit.id,
          pipeline_id: pipeline.id,
          status: "active",
          openings: 1,
          skills: [],
          staff_id: staff.id,
        })
        .select("id")
        .single<{ id: number }>(),
    );
    const { error } = await adminSupabase.from("applications").insert(
      [ada, alan].map((candidate, index) => ({
        vacancy_id: vacancy.id,
        candidate_id: candidate.id,
        stage_id: firstStage.id,
        stage_entered_at: new Date().toISOString(),
        index,
        staff_id: staff.id,
      })),
    );
    if (error) {
      throw new Error(`Failed to create applications: ${error.message}`);
    }
    vacancyId = vacancy.id;
  });

  test("a drag that closes the vacancy shows no error", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "Mobile moves cards with the stage select");
    const stages = await single(
      adminSupabase
        .from("pipeline_stages")
        .select("id, kind, pipelines!inner(is_default)")
        .eq("pipelines.is_default", true),
    );
    const interview = stages.find((stage) => stage.kind === "interview")!;
    const applications = await single(
      adminSupabase
        .from("applications")
        .update({ stage_id: interview.id })
        .eq("vacancy_id", vacancyId)
        .select("candidate_id"),
    );
    // the letter needs the identity document of the candidate
    const { error } = await adminSupabase
      .from("candidates")
      .update({
        date_of_birth: "1990-05-01",
        document_type: "passport",
        document_number: "FE 482913",
      })
      .in(
        "id",
        applications.map((application) => application.candidate_id),
      );
    expect(error).toBeNull();
    const reorders: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/rest/v1/rpc/reorder_applications")) {
        reorders.push(request.url());
      }
    });

    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("link", { name: "Vacancies" })).toBeVisible();

    await page.goto(`/#/vacancies/${vacancyId}/show`);
    const card = page
      .getByRole("region", { name: "Interview", exact: true })
      .getByRole("listitem", { name: "Ada Lovelace" });
    await expect(card).toBeVisible();
    // a drag cannot reach a column that is scrolled out of view
    await page
      .getByRole("region", { name: "Recommended", exact: true })
      .scrollIntoViewIfNeeded();
    // each key must wait for the drag to take the previous one
    await card.focus();
    await page.keyboard.press("Space");
    await expect(page.getByText(/You have lifted an item/)).toBeAttached();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByText(/You have moved the item/)).toBeAttached();
    await page.keyboard.press("Space");
    await page.getByRole("button", { name: "Confirm recommendation" }).click();

    await expect(page.getByText(/Ada Lovelace recommended/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Duplicate as new" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Show Declined (1)" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Only the working recruiter or an administrator can do this",
      ),
    ).toBeHidden();
    expect(reorders).toEqual([]);
  });

  test("drag a card to the next stage", async ({ page, isMobile }) => {
    test.skip(isMobile, "Mobile moves cards with the stage select");

    await page.goto("/");
    await page.getByLabel("Email").fill("john@doe.com");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("link", { name: "Vacancies" })).toBeVisible();

    await page.goto(`/#/vacancies/${vacancyId}/show`);
    const firstColumn = page.locator("section[data-stage-id]").first();
    const secondColumn = page.locator("section[data-stage-id]").nth(1);
    const card = firstColumn.getByRole("listitem", { name: "Ada Lovelace" });
    await expect(card).toBeVisible();

    // keyboard drag and drop: lift, move to the next column, drop
    const historyWritten = page.waitForResponse(
      (response) =>
        response.url().includes("/rest/v1/rpc/move_application") &&
        response.request().method() === "POST",
    );
    await card.focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Space");

    await expect(
      secondColumn.getByRole("listitem", { name: "Ada Lovelace" }),
    ).toBeVisible();

    // the move is stored with its history: it survives a reload
    expect((await historyWritten).ok()).toBe(true);
    await page.reload();
    await expect(
      page
        .locator("section[data-stage-id]")
        .nth(1)
        .getByRole("listitem", { name: "Ada Lovelace" }),
    ).toBeVisible();
  });
});
