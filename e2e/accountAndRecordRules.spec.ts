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

const person = (name: string, administrator = false) => ({
  first_name: name,
  last_name: "Doe",
  email: `${name.toLowerCase()}@doe.com`,
  password: "password",
  administrator,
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

// Database and function rules only, no browser: one project is enough
test.beforeEach(({ isMobile }) => {
  test.skip(isMobile, "No user interface involved");
});

test("a login email changes through an administrator only, and the log names them", async ({
  createStaff,
}) => {
  const admin = await createStaff(person("Ada", true));
  const recruiter = await createStaff(person("Rita"));
  const emailOf = async (id: number) =>
    (await adminSupabase.from("staff").select("email").eq("id", id).single())
      .data!.email;

  const own = await signedInClient(recruiter.email);
  const self = await own.auth.updateUser({ email: "elsewhere@doe.com" });
  expect(self.error).toBeTruthy();
  expect(await emailOf(recruiter.id)).toBe(recruiter.email);

  const asAdmin = await signedInClient(admin.email);
  const changed = await asAdmin.functions.invoke("users", {
    method: "PATCH",
    body: {
      staff_id: recruiter.id,
      email: "rita.new@doe.com",
      first_name: "Rita",
      last_name: "Doe",
      administrator: true,
      disabled: false,
    },
  });
  expect(changed.error).toBeNull();
  expect(await emailOf(recruiter.id)).toBe("rita.new@doe.com");

  const log = await adminSupabase
    .from("audit_log")
    .select("field, staff_id")
    .eq("entity", "recruiter")
    .eq("entity_id", recruiter.id)
    .in("field", ["email", "administrator"])
    .order("field");
  // the first entry of the flag is the fixture's own
  expect(log.data!.filter((row) => row.staff_id !== null)).toEqual([
    { field: "administrator", staff_id: admin.id },
    { field: "email", staff_id: admin.id },
  ]);
});

test("closed vacancies, issued letters and deleted candidates are protected", async ({
  createStaff,
  createUnit,
  createCandidate,
}) => {
  const admin = await createStaff(person("Ada", true));
  const recruiter = await createStaff(person("Rita"));
  const unit = await createUnit({ name: "Unit One", staffId: admin.id });
  const candidate = await createCandidate({
    first_name: "Grace",
    last_name: "Hopper",
    staff_id: recruiter.id,
  });
  const stage = (
    await adminSupabase
      .from("pipeline_stages")
      .select("id, pipeline_id")
      .eq("kind", "in_progress")
      .limit(1)
      .single()
  ).data!;
  const vacancy = await insert("vacancies", {
    title: "Systems technician",
    unit_id: unit.id,
    pipeline_id: stage.pipeline_id,
    staff_id: recruiter.id,
  });
  const application = await insert("applications", {
    vacancy_id: vacancy.id,
    candidate_id: candidate.id,
    stage_id: stage.id,
  });
  const letterFields = {
    application_id: application.id,
    candidate_id: candidate.id,
    vacancy_id: vacancy.id,
    decision_date: "2026-01-01",
    body: "As issued",
  };
  // a typed number at the top of the range must not stop the numbering
  const tag = uniqueTag();
  const letter = await insert("recommendation_letters", {
    ...letterFields,
    letter_number: `${tag}-2026-999999999`,
  });
  const own = await signedInClient(recruiter.email);
  const next = await own.rpc("next_letter_number", {
    p_format: `${tag}-[year]-[sequence]`,
    p_year: 2026,
  });
  expect(next.data).toBe(`${tag}-2026-0001`);

  // a format without [sequence] is offered as typed only while it is free
  const offer = async () =>
    (await own.rpc("next_letter_number", { p_format: tag, p_year: 2026 })).data;
  expect(await offer()).toBe(tag);
  await insert("recommendation_letters", {
    ...letterFields,
    letter_number: tag,
  });
  expect(await offer()).toBe(`${tag}-0001`);

  // the number of a deleted letter is refused, whoever inserts it
  const used = `${tag}-2026-0001`;
  const spare = await insert("recommendation_letters", {
    ...letterFields,
    letter_number: used,
  });
  await adminSupabase
    .from("recommendation_letters")
    .delete()
    .eq("id", spare.id);
  const asAdmin = await signedInClient(admin.email);
  for (const client of [own, asAdmin, adminSupabase]) {
    const reused = await client
      .from("recommendation_letters")
      .insert({ ...letterFields, letter_number: used });
    expect(reused.error?.code).toBe("23505");
    expect(reused.error?.message).toContain(
      "recommendation_letters_letter_number_key",
    );
  }

  const rewritten = await own
    .from("recommendation_letters")
    .update({ body: "Rewritten" })
    .eq("id", letter.id);
  expect(rewritten.error?.code).toBe("42501");

  await own.from("candidates").update({ city: "Lviv" }).eq("id", candidate.id);
  await adminSupabase
    .from("vacancies")
    .update({ status: "filled" })
    .eq("id", vacancy.id);
  const moved = await own
    .from("applications")
    .update({ rejection_reason: "other" })
    .eq("id", application.id)
    .select("id");
  expect(moved.data).toEqual([]);
  for (const table of ["recommendation_letters", "applications"] as const) {
    const removed = await own
      .from(table)
      .delete()
      .eq("id", table === "applications" ? application.id : letter.id)
      .select("id");
    expect(removed.data).toEqual([]);
  }

  const history = () =>
    own
      .from("audit_log")
      .select("field")
      .eq("entity", "candidate")
      .eq("entity_id", candidate.id);
  expect((await history()).data).toEqual([{ field: "city" }]);
  await adminSupabase.from("candidates").delete().eq("id", candidate.id);
  expect((await history()).data).toEqual([]);

  // a disabled account reads no deleted numbers
  await adminSupabase
    .from("staff")
    .update({ disabled: true })
    .eq("id", recruiter.id);
  expect((await own.rpc("deleted_letter_numbers")).data).toEqual([]);
});
