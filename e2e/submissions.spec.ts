import { adminSupabase, expect, test } from "./fixtures";

test.describe("unit submissions", () => {
  test("a submitted candidate shows on the Submissions page and the unit page", async ({
    page,
    isMobile,
    createStaff,
    createUnit,
    createCandidate,
  }) => {
    // The submission log is a desktop table; the mobile layout is not designed yet
    test.skip(isMobile, "Submissions table is desktop only");
    const staff = await createStaff({
      first_name: "Rita",
      last_name: "Recruiter",
      email: "rita@agency.test",
      password: "password",
    });
    const unit = await createUnit({
      name: "Globex Corp",
      staffId: staff.id,
    });
    const candidate = await createCandidate({
      first_name: "Ada",
      last_name: "Lovelace",
      title: "Engineer",
      staff_id: staff.id,
    });

    const { data: pipeline } = await adminSupabase
      .from("pipelines")
      .select("id")
      .eq("is_default", true)
      .single();
    const { data: stages } = await adminSupabase
      .from("pipeline_stages")
      .select("id, kind")
      .eq("pipeline_id", pipeline!.id)
      .order("position");
    const submittedStage = stages!.find((stage) => stage.kind === "interview");
    const { data: vacancy, error: vacancyError } = await adminSupabase
      .from("vacancies")
      .insert({
        title: "Platform engineer",
        unit_id: unit.id,
        pipeline_id: pipeline!.id,
        staff_id: staff.id,
      })
      .select("id")
      .single();
    expect(vacancyError).toBeNull();
    // What moveApplication stamps when a card enters the interview stage
    const { error: applicationError } = await adminSupabase
      .from("applications")
      .insert({
        vacancy_id: vacancy!.id,
        candidate_id: candidate.id,
        stage_id: submittedStage!.id,
        submitted_at: new Date().toISOString(),
        submitted_by: staff.id,
      });

    expect(applicationError).toBeNull();

    await page.goto("/");
    await page.getByLabel("Email").fill("rita@agency.test");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();

    // Signed in once the app navigation is rendered (links on every viewport)
    await expect(page.getByRole("link", { name: "Candidates" })).toBeVisible();
    await page.goto("/#/submissions");
    await expect(
      page.getByRole("cell", { name: "Ada Lovelace" }),
    ).toBeVisible();
    await expect(page.getByText("Platform engineer")).toBeVisible();
    await expect(page.getByRole("row", { name: /Ada Lovelace/ })).toContainText(
      "Interview",
    );
    await page.getByRole("tab", { name: "This week" }).click();
    await expect(
      page.getByRole("cell", { name: "Ada Lovelace" }),
    ).toBeVisible();

    await page.goto(`/#/units/${unit.id}/show/submissions`);
    await expect(page.getByText("Ada Lovelace")).toBeVisible();
  });

  test("a merge keeps the submission of a declined duplicate application", async ({
    page,
    isMobile,
    createStaff,
    createUnit,
    createCandidate,
  }) => {
    test.skip(isMobile, "Merging and the Submissions table are desktop only");
    const staff = await createStaff({
      first_name: "Rita",
      last_name: "Recruiter",
      email: "rita@agency.test",
      password: "password",
      // only an administrator merges records that share no identifier
      administrator: true,
    });
    const unit = await createUnit({ name: "Globex Corp", staffId: staff.id });
    const kept = await createCandidate({
      first_name: "Ada",
      last_name: "Lovelace",
      staff_id: staff.id,
    });
    const duplicate = await createCandidate({
      first_name: "Ada",
      last_name: "Lovelace-King",
      staff_id: staff.id,
    });
    const { data: pipeline } = await adminSupabase
      .from("pipelines")
      .select("id")
      .eq("is_default", true)
      .single();
    const { data: stages } = await adminSupabase
      .from("pipeline_stages")
      .select("id, kind")
      .eq("pipeline_id", pipeline!.id)
      .order("position");
    const stageOfKind = (kind: string) =>
      stages!.find((stage) => stage.kind === kind)!.id;
    const { data: vacancy } = await adminSupabase
      .from("vacancies")
      .insert({
        title: "Platform engineer",
        unit_id: unit.id,
        pipeline_id: pipeline!.id,
        staff_id: staff.id,
      })
      .select("id")
      .single();
    const submittedAt = "2026-01-15T10:00:00+00:00";
    const { error } = await adminSupabase.from("applications").insert([
      {
        vacancy_id: vacancy!.id,
        candidate_id: kept.id,
        stage_id: stageOfKind("in_progress"),
        submitted_at: null,
        submitted_by: null,
      },
      {
        vacancy_id: vacancy!.id,
        candidate_id: duplicate.id,
        stage_id: stageOfKind("declined"),
        submitted_at: submittedAt,
        submitted_by: staff.id,
      },
    ]);
    expect(error).toBeNull();

    await page.goto("/");
    await page.getByLabel("Email").fill("rita@agency.test");
    await page.getByLabel("Password").fill("password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("link", { name: "Candidates" })).toBeVisible();

    await page.goto(`/#/candidates/${duplicate.id}/show`);
    await page.getByRole("button", { name: "Merge with a duplicate" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("combobox").click();
    await page.keyboard.type("Ada Lovelace");
    const option = page.getByRole("option", { name: /Ada Lovelace(?!-King)/ });
    await expect(async () => {
      if (!(await option.isVisible())) {
        await dialog.getByRole("combobox").click();
      }
      await option.click({ timeout: 1000 });
    }).toPass();
    await dialog.getByRole("button", { name: "Merge", exact: true }).click();
    await expect(
      page.getByText("Candidates merged successfully"),
    ).toBeVisible();

    const { data: applications } = await adminSupabase
      .from("applications")
      .select("candidate_id, submitted_at, submitted_by")
      .eq("vacancy_id", vacancy!.id);
    expect(applications).toEqual([
      {
        candidate_id: kept.id,
        submitted_at: submittedAt,
        submitted_by: staff.id,
      },
    ]);

    await page.goto("/#/submissions");
    await expect(page.getByRole("row", { name: /Ada Lovelace/ })).toContainText(
      "Rita Recruiter",
    );
  });
});
