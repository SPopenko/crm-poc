import { adminSupabase, expect, test } from "./fixtures";

test.describe("duplicate candidates", () => {
  test("merging from the record keeps the merged-away ID searchable", async ({
    page,
    isMobile,
    createStaff,
    createCandidate,
    createUnit,
  }) => {
    test.skip(isMobile, "Merging is a desktop action");
    const staff = await createStaff({
      first_name: "Rita",
      last_name: "Recruiter",
      email: "rita@agency.test",
      password: "password",
      // only an administrator merges candidates
      administrator: true,
    });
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
    // Both records applied to the same vacancy and both got a letter
    const unit = await createUnit({
      name: "Globex Unit",
      staffId: staff.id,
    });
    const { data: stage } = await adminSupabase
      .from("pipeline_stages")
      .select("id, pipeline_id")
      .eq("kind", "recommended")
      .limit(1)
      .single();
    const { data: vacancy } = await adminSupabase
      .from("vacancies")
      .insert({
        title: "Systems technician",
        unit_id: unit.id,
        pipeline_id: stage!.pipeline_id,
      })
      .select("id")
      .single();
    for (const candidate of [kept, duplicate]) {
      const { data: application } = await adminSupabase
        .from("applications")
        .insert({
          vacancy_id: vacancy!.id,
          candidate_id: candidate.id,
          stage_id: stage!.id,
        })
        .select("id")
        .single();
      const { error } = await adminSupabase
        .from("recommendation_letters")
        .insert({
          application_id: application!.id,
          candidate_id: candidate.id,
          vacancy_id: vacancy!.id,
          letter_number: `RL-${candidate.id}`,
          decision_date: "2026-12-01",
          body: "Recommended",
        });
      expect(error).toBeNull();
      const interview = await adminSupabase.from("interviews").insert({
        application_id: application!.id,
        scheduled_at: "2026-12-20T10:00:00Z",
        format: "phone",
      });
      expect(interview.error).toBeNull();
    }
    const { data: duplicateRow } = await adminSupabase
      .from("candidates")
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

    await page.goto(`/#/candidates/${duplicate.id}/show`);
    await page.getByRole("button", { name: "Merge with a duplicate" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("combobox").click();
    await page.keyboard.type("Ada Lovelace");
    // The option list re-renders while the search results arrive, and may close:
    // reopen it and retry the click
    const option = page.getByRole("option", { name: /Ada Lovelace(?!-King)/ });
    await expect(async () => {
      if (!(await option.isVisible())) {
        await dialog.getByRole("combobox").click();
      }
      await option.click({ timeout: 1000 });
    }).toPass();
    await expect(dialog.getByText(/stays as an alias/)).toContainText(
      mergedAwayCode,
    );
    // The confirmation names the record that will be kept, with its ID
    await expect(dialog.getByText(/All data moves to/)).toContainText(
      /All data moves to Ada Lovelace \((UA-\d{6}-\d|FN-\d{6}-[A-Z])\)/,
    );
    await dialog.getByRole("button", { name: "Merge", exact: true }).click();
    await expect(
      page.getByText("Candidates merged successfully"),
    ).toBeVisible();

    const { count } = await adminSupabase
      .from("candidates")
      .select("id", { count: "exact", head: true })
      .eq("id", duplicate.id);
    expect(count).toBe(0);

    // Neither letter is lost
    const { data: letters } = await adminSupabase
      .from("recommendation_letters")
      .select("candidate_id")
      .eq("vacancy_id", vacancy!.id);
    expect(letters).toEqual([
      { candidate_id: kept.id },
      { candidate_id: kept.id },
    ]);

    // Nor is the interview of the duplicate application
    const { data: applications } = await adminSupabase
      .from("applications")
      .select("interviews(id)")
      .eq("vacancy_id", vacancy!.id);
    expect(applications).toHaveLength(1);
    expect(applications![0].interviews).toHaveLength(2);

    // The old ID still finds the record that was kept
    await page.goto("/#/candidates");
    await page.getByPlaceholder(/Search name, ID/).fill(mergedAwayCode);
    await expect(page.getByText("Ada Lovelace")).toBeVisible();
  });
});
