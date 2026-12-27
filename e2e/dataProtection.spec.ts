import { createClient } from "@supabase/supabase-js";

import { adminSupabase, expect, test } from "./fixtures";
import { uniqueTag } from "./recruitingScenarios";

const signedInClient = async (email: string) => {
  const client = createClient(
    process.env.VITE_SUPABASE_URL ?? "http://127.0.0.1:54341",
    process.env.VITE_SB_PUBLISHABLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
  await client.auth.signInWithPassword({ email, password: "password" });
  return client;
};

test.describe("data protection rules", () => {
  test("files and history are protected from a recruiter", async ({
    isMobile,
    createStaff,
    createCandidate,
  }) => {
    test.skip(isMobile, "Access rules do not depend on the screen size");
    const recruiter = await createStaff({
      first_name: "Rita",
      last_name: "Recruiter",
      email: "rita@doe.com",
      password: "password",
    });
    const candidate = await createCandidate({
      first_name: "Ricky",
      last_name: "Rice",
      staff_id: recruiter.id,
    });
    const client = await signedInClient("rita@doe.com");
    const bucket = client.storage.from("attachments");
    const name = `0.${Date.now()}.txt`;
    expect((await bucket.upload(name, new Blob(["cv"]))).error).toBeNull();

    // Active content and direct deletes are refused
    const page = new Blob(["<p>x</p>"], { type: "text/html" });
    expect((await bucket.upload(`0.1${Date.now()}`, page)).error).toBeTruthy();
    await bucket.remove([name]);
    const listed = await adminSupabase.storage
      .from("attachments")
      .list("", { search: name });
    expect(listed.data).toHaveLength(1);

    // Identity values are not copied into the history
    await client
      .from("candidates")
      .update({ document_number: "AB123456", first_name: "Rick" })
      .eq("id", candidate.id);
    const history = await adminSupabase
      .from("audit_log")
      .select("field, new_value")
      .eq("entity", "candidate")
      .eq("entity_id", candidate.id);
    expect(history.data).toContainEqual({
      field: "document_number",
      new_value: null,
    });

    // Creations are for administrators; ordinary changes are for everyone
    const visible = await client
      .from("audit_log")
      .select("action, field")
      .eq("entity_id", candidate.id);
    expect(visible.data).toEqual([{ action: "update", field: "first_name" }]);
  });

  test("a deleted candidate's resume is removed from storage", async ({
    isMobile,
    createStaff,
    createCandidate,
  }) => {
    test.skip(isMobile, "Access rules do not depend on the screen size");
    const admin = await createStaff({
      first_name: "Ada",
      last_name: "Admin",
      email: "ada@doe.com",
      password: "password",
      administrator: true,
    });
    const candidate = await createCandidate({
      first_name: "Ricky",
      last_name: "Rice",
      staff_id: admin.id,
    });
    const name = `0.${Date.now()}.txt`;
    const bucket = adminSupabase.storage.from("attachments");
    await bucket.upload(name, "cv", { contentType: "text/plain" });
    await adminSupabase
      .from("candidates")
      .update({
        resume: { path: name, src: bucket.getPublicUrl(name).data.publicUrl },
      })
      .eq("id", candidate.id);
    const client = await signedInClient("ada@doe.com");

    await client.from("candidates").delete().eq("id", candidate.id);

    await expect
      .poll(
        async () => (await bucket.list("", { search: name })).data?.length,
        {
          timeout: 20000,
        },
      )
      .toBe(0);
  });

  test("an administrator erases personal data past the retention period", async ({
    isMobile,
    createStaff,
    createCandidate,
  }) => {
    test.skip(isMobile, "Access rules do not depend on the screen size");
    const admin = await createStaff({
      first_name: "Ada",
      last_name: "Admin",
      email: "ada@doe.com",
      password: "password",
      administrator: true,
    });
    await createStaff({
      first_name: "Rita",
      last_name: "Recruiter",
      email: "rita@doe.com",
      password: "password",
    });
    const insert = async (table: string, values: Record<string, unknown>) => {
      const { data, error } = await adminSupabase
        .from(table)
        .insert(values)
        .select()
        .single();
      expect(error).toBeNull();
      return data;
    };
    const unit = await insert("units", { name: "Unit One" });
    const stages = await adminSupabase
      .from("pipeline_stages")
      .select("id, pipeline_id")
      .eq("kind", "in_progress")
      .limit(1)
      .single();
    // one vacancy closed long ago, one still open
    const vacancy = (title: string, values: Record<string, unknown>) =>
      insert("vacancies", {
        title,
        unit_id: unit.id,
        pipeline_id: stages.data!.pipeline_id,
        staff_id: admin.id,
        ...values,
      });
    const old = await vacancy("Old", {
      status: "cancelled",
      opened_at: "2020-01-01",
      closed_at: "2020-02-01",
    });
    const open = await vacancy("Open", {});
    const candidate = async (name: string, vacancyIds: number[]) => {
      const candidate = await createCandidate({
        first_name: name,
        last_name: "Rice",
        staff_id: admin.id,
      });
      await adminSupabase
        .from("candidates")
        .update({ document_number: "AB123456" })
        .eq("id", candidate.id);
      const applications = [];
      for (const vacancy_id of vacancyIds) {
        applications.push(
          await insert("applications", {
            vacancy_id,
            candidate_id: candidate.id,
            stage_id: stages.data!.id,
          }),
        );
      }
      return { candidate, applications };
    };
    const ended = await candidate("Ended", [old.id]);
    const active = await candidate("Active", [old.id, open.id]);
    const purgedNumber = uniqueTag();
    const letter = await insert("recommendation_letters", {
      application_id: ended.applications[0].id,
      candidate_id: ended.candidate.id,
      vacancy_id: old.id,
      // a deleted number stays taken in the audit log, across runs
      letter_number: purgedNumber,
      decision_date: "2020-01-15",
      body: "Personal text",
    });
    await adminSupabase
      .from("recommendation_letters")
      .delete()
      .eq("id", letter.id);

    // an older history entry that still holds a whole record
    await insert("audit_log", {
      entity: "candidate",
      entity_id: ended.candidate.id,
      action: "merge",
      field: "merged_candidate",
      old_value: { id: 0, document_number: "CD654321" },
    });

    const recruiter = await signedInClient("rita@doe.com");
    const refused = await recruiter.rpc("purge_expired_personal_data", {
      p_dry_run: false,
    });
    expect(refused.error).toBeTruthy();

    const client = await signedInClient("ada@doe.com");
    const counted = await client.rpc("purge_expired_personal_data");
    expect(counted.data).toEqual({ candidates: 1, logEntries: 1, letters: 1 });
    const erased = await client.rpc("purge_expired_personal_data", {
      p_dry_run: false,
    });
    expect(erased.data).toEqual(counted.data);

    const kept = await adminSupabase
      .from("candidates")
      .select("first_name, document_number")
      .in("id", [ended.candidate.id, active.candidate.id])
      .order("first_name");
    expect(kept.data).toEqual([
      { first_name: "Active", document_number: "AB123456" },
      { first_name: "Ended", document_number: null },
    ]);
    const snapshot = await adminSupabase
      .from("audit_log")
      .select("old_value")
      .eq("entity", "letter")
      .eq("entity_id", letter.id)
      .eq("action", "delete")
      .single();
    expect(snapshot.data!.old_value).toMatchObject({
      purged: true,
      // the number stays taken after the purge
      letter_number: purgedNumber,
    });
    expect(snapshot.data!.old_value).not.toHaveProperty("body");
    const merged = await adminSupabase
      .from("audit_log")
      .select("old_value")
      .eq("entity_id", ended.candidate.id)
      .eq("field", "merged_candidate")
      .single();
    expect(merged.data!.old_value).toEqual({ id: 0 });
  });
});
