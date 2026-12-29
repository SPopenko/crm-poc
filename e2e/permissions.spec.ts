import { createClient } from "@supabase/supabase-js";

import { test, expect, adminSupabase } from "./fixtures";
import { uniqueTag } from "./recruitingScenarios";

const client = () =>
  createClient(
    process.env.VITE_SUPABASE_URL ?? "http://127.0.0.1:54341",
    process.env.VITE_SB_PUBLISHABLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

// Database rules only, no browser: one project is enough
test("a recruiter cannot change what another recruiter works on", async ({
  isMobile,
  createStaff,
  createUnit,
  createCandidate,
}) => {
  test.skip(isMobile, "No user interface involved");
  const owner = await createStaff({
    first_name: "Olga",
    last_name: "Owner",
    email: "olga@agency.test",
    password: "password",
  });
  const other = await createStaff({
    first_name: "Rita",
    last_name: "Recruiter",
    email: "rita@agency.test",
    password: "password",
  });
  const unit = await createUnit({ name: "Acme", staffId: owner.id });
  const candidate = await createCandidate({
    first_name: "Ada",
    last_name: "Lovelace",
    staff_id: owner.id,
  });
  const { data: pipeline } = await adminSupabase
    .from("pipelines")
    .select("id")
    .eq("is_default", true)
    .single();
  const { data: stage } = await adminSupabase
    .from("pipeline_stages")
    .select("id")
    .eq("pipeline_id", pipeline!.id)
    .order("position")
    .limit(1)
    .single();
  const { data: vacancy } = await adminSupabase
    .from("vacancies")
    .insert({
      title: "Systems technician",
      unit_id: unit.id,
      pipeline_id: pipeline!.id,
      staff_id: owner.id,
    })
    .select("id")
    .single();
  const application = {
    vacancy_id: vacancy!.id,
    candidate_id: candidate.id,
    stage_id: stage!.id,
  };

  const recruiter = client();
  await recruiter.auth.signInWithPassword({
    email: other.email,
    password: "password",
  });
  const forbidden = await recruiter.from("applications").insert(application);
  expect(forbidden.error?.code).toBe("42501");

  const { data: created, error } = await adminSupabase
    .from("applications")
    .insert(application)
    .select("id")
    .single();
  expect(error).toBeNull();
  const history = {
    application_id: created!.id,
    to_stage_id: stage!.id,
    to_stage_name: "Applied",
  };
  const seeded = await adminSupabase
    .from("application_stage_changes")
    .insert(history);
  expect(seeded.error).toBeNull();

  const forged = await recruiter
    .from("application_stage_changes")
    .insert(history);
  expect(forged.error?.code).toBe("42501");
  // no update or delete policy: the statements match no row
  await recruiter
    .from("application_stage_changes")
    .delete()
    .eq("application_id", created!.id);
  await recruiter.from("candidates").delete().eq("id", candidate.id);
  const { count } = await adminSupabase
    .from("application_stage_changes")
    .select("id", { count: "exact", head: true })
    .eq("application_id", created!.id);
  expect(count).toBe(1);

  const working = client();
  await working.auth.signInWithPassword({
    email: owner.email,
    password: "password",
  });
  const allowed = await working
    .from("application_stage_changes")
    .insert(history);
  expect(allowed.error).toBeNull();

  // signed-out callers cannot use the helpers
  const anonymous = client();
  for (const [name, args] of [
    ["issue_candidate_code", { citizenship: "UA" }],
    ["search_candidates", { query: "Ada" }],
    ["get_domain_favicon", { domain_name: "example.com" }],
  ] as const) {
    const call = await anonymous.rpc(name, args);
    expect(call.error?.code).toBe("42501");
  }
});

test("the database applies the recruiter rules to authorship, closed vacancies and shared records", async ({
  isMobile,
  createStaff,
  createUnit,
  createCandidate,
}) => {
  test.skip(isMobile, "No user interface involved");
  const admin = await createStaff({
    administrator: true,
    first_name: "Ada",
    last_name: "Admin",
    email: "ada@agency.test",
    password: "password",
  });
  const owner = await createStaff({
    first_name: "Olga",
    last_name: "Owner",
    email: "olga@agency.test",
    password: "password",
  });
  const other = await createStaff({
    first_name: "Rita",
    last_name: "Recruiter",
    email: "rita@agency.test",
    password: "password",
  });
  const unit = await createUnit({ name: "Acme", staffId: admin.id });
  const candidate = await createCandidate({
    first_name: "Grace",
    last_name: "Hopper",
    staff_id: owner.id,
  });
  const duplicate = await createCandidate({
    first_name: "Grace",
    last_name: "Hopper",
    staff_id: owner.id,
  });
  const { data: stages } = await adminSupabase
    .from("pipeline_stages")
    .select("id, kind, pipeline_id, pipelines!inner(is_default)")
    .eq("pipelines.is_default", true)
    .order("position");
  const interview = stages!.find((stage) => stage.kind === "interview")!;
  const { data: contactPoint } = await adminSupabase
    .from("unit_contact_points")
    .insert({ unit_id: unit.id, name: "Dana Decider" })
    .select("id")
    .single();
  const vacancyFields = {
    title: "Systems technician",
    unit_id: unit.id,
    pipeline_id: interview.pipeline_id,
    staff_id: owner.id,
    decision_maker_id: contactPoint!.id,
  };
  const { data: vacancy } = await adminSupabase
    .from("vacancies")
    .insert(vacancyFields)
    .select("id")
    .single();

  const signIn = async (email: string) => {
    const supabase = client();
    await supabase.auth.signInWithPassword({ email, password: "password" });
    return supabase;
  };
  const working = await signIn(owner.email);
  const recruiter = await signIn(other.email);

  // authorship and stamps come from the database, not from the request
  const note = await working
    .from("candidate_notes")
    .insert({ candidate_id: candidate.id, text: "Called", staff_id: other.id })
    .select("id, staff_id")
    .single();
  expect(note.data?.staff_id).toBe(owner.id);
  const application = await working
    .from("applications")
    .insert({
      vacancy_id: vacancy!.id,
      candidate_id: candidate.id,
      stage_id: interview.id,
      submitted_by: other.id,
      submitted_at: "2001-01-01T00:00:00Z",
    })
    .select("id, submitted_by, submitted_at")
    .single();
  expect(application.data?.submitted_by).toBe(owner.id);
  expect(application.data?.submitted_at).not.toContain("2001");

  // a submission starts on entering an interview or recommended stage, not on
  // a later edit of the card
  const { data: recommended } = await adminSupabase
    .from("pipeline_stages")
    .select("id")
    .eq("pipeline_id", interview.pipeline_id)
    .eq("kind", "recommended")
    .single();
  const { data: applied } = await adminSupabase
    .from("pipeline_stages")
    .select("id")
    .eq("pipeline_id", interview.pipeline_id)
    .eq("kind", "in_progress")
    .order("position")
    .limit(1)
    .single();
  // written by the server, so it has no submission date
  const { data: seeded } = await adminSupabase
    .from("applications")
    .insert({
      vacancy_id: vacancy!.id,
      candidate_id: duplicate.id,
      stage_id: interview.id,
    })
    .select("id")
    .single();
  const update = (values: { index?: number; stage_id?: number }) =>
    working
      .from("applications")
      .update(values)
      .eq("id", seeded!.id)
      .select("submitted_at")
      .single();
  expect((await update({ index: 3 })).data?.submitted_at).toBeNull();
  expect(
    (await update({ stage_id: applied!.id })).data?.submitted_at,
  ).toBeNull();
  expect(
    (await update({ stage_id: recommended!.id })).data?.submitted_at,
  ).not.toBeNull();
  const letter = await working
    .from("recommendation_letters")
    .insert({
      application_id: application.data!.id,
      candidate_id: duplicate.id,
      vacancy_id: vacancy!.id,
      // a deleted number stays taken in the audit log, across runs
      letter_number: uniqueTag(),
      decision_date: "2026-01-01",
      body: "Letter",
      issued_by: other.id,
    })
    .select("candidate_id, issued_by")
    .single();
  expect(letter.data).toEqual({
    candidate_id: candidate.id,
    issued_by: owner.id,
  });

  // another recruiter cannot take over what is not theirs
  const edited = await recruiter
    .from("candidate_notes")
    .update({ text: "Changed" })
    .eq("id", note.data!.id)
    .select("id");
  expect(edited.data).toEqual([]);
  const assigned = await recruiter
    .from("vacancies")
    .insert({ ...vacancyFields, decision_maker_id: null });
  expect(assigned.error?.code).toBe("42501");
  const removed = await recruiter
    .from("unit_contact_points")
    .delete()
    .eq("id", contactPoint!.id)
    .select("id");
  expect(removed.data).toEqual([]);

  // recruiters cannot merge records that share nothing
  const refused = await recruiter.functions.invoke("merge_candidates", {
    body: { loserId: duplicate.id, winnerId: candidate.id },
  });
  expect(refused.error?.context.status).toBe(403);
  const kept = await adminSupabase
    .from("candidates")
    .select("id")
    .eq("id", duplicate.id);
  expect(kept.data).toHaveLength(1);

  // but they can merge two records of the same person
  const phone_jsonb = [{ number: "+44 20 7946 0958", type: "Work" }];
  const twins = await adminSupabase
    .from("candidates")
    .insert([
      { first_name: "Alan", last_name: "Turing", phone_jsonb },
      { first_name: "Alan", last_name: "Turing", phone_jsonb },
    ])
    .select("id");
  const [first, second] = twins.data!;
  const merged = await recruiter.functions.invoke("merge_candidates", {
    body: { loserId: second.id, winnerId: first.id },
  });
  expect(merged.error).toBeNull();

  // a closed vacancy stays closed
  await working
    .from("vacancies")
    .update({ status: "filled" })
    .eq("id", vacancy!.id);
  for (const change of [{ status: "active" }, { title: "Renamed" }]) {
    const result = await working
      .from("vacancies")
      .update(change)
      .eq("id", vacancy!.id);
    expect(result.error?.code).toBe("42501");
  }

  // signed-out callers reach no table, only the initialisation flag
  const anonymous = client();
  const candidates = await anonymous.from("candidates").select("id");
  expect(candidates.error?.code).toBe("42501");
  const state = await anonymous.from("init_state").select("*");
  expect(state.error).toBeNull();
});

test("a vacancy saved without a recruiter stays unassigned until someone takes it", async ({
  isMobile,
  createStaff,
}) => {
  test.skip(isMobile, "No user interface involved");
  const admin = await createStaff({
    administrator: true,
    first_name: "Ada",
    last_name: "Admin",
    email: "ada@agency.test",
    password: "password",
  });
  const creator = await createStaff({
    first_name: "Olga",
    last_name: "Owner",
    email: "olga@agency.test",
    password: "password",
  });
  const taker = await createStaff({
    first_name: "Rita",
    last_name: "Recruiter",
    email: "rita@agency.test",
    password: "password",
  });
  const signIn = async (email: string) => {
    const supabase = client();
    await supabase.auth.signInWithPassword({ email, password: "password" });
    return supabase;
  };
  const { data: pipeline } = await adminSupabase
    .from("pipelines")
    .select("id")
    .eq("is_default", true)
    .single();
  const takerClient = await signIn(taker.email);

  for (const staff of [admin, creator]) {
    const supabase = await signIn(staff.email);

    // units and candidates still belong to whoever creates them
    const unit = await supabase
      .from("units")
      .insert({ name: `Unit of ${staff.first_name}` })
      .select("id, staff_id")
      .single();
    expect(unit.data?.staff_id).toBe(staff.id);
    const candidate = await supabase
      .from("candidates")
      .insert({ first_name: "Grace", last_name: "Hopper" })
      .select("staff_id")
      .single();
    expect(candidate.data?.staff_id).toBe(staff.id);

    const vacancy = await supabase
      .from("vacancies")
      .insert({
        title: "Systems technician",
        unit_id: unit.data!.id,
        pipeline_id: pipeline!.id,
        staff_id: null,
      })
      .select("id, staff_id")
      .single();
    expect(vacancy.error).toBeNull();
    expect(vacancy.data!.staff_id).toBeNull();

    const taken = await takerClient
      .from("vacancies")
      .update({ staff_id: taker.id })
      .eq("id", vacancy.data!.id)
      .select("id");
    expect(taken.data).toHaveLength(1);
  }
});

test("codes, record ids and letter numbers come out right whatever the client sends", async ({
  isMobile,
  createStaff,
  createCandidate,
}) => {
  test.skip(isMobile, "No user interface involved");
  const recruiter = await createStaff({
    first_name: "Rita",
    last_name: "Recruiter",
    email: "rita@agency.test",
    password: "password",
  });
  const existing = await createCandidate({
    first_name: "Ada",
    last_name: "Lovelace",
    staff_id: recruiter.id,
  });
  const supabase = client();
  await supabase.auth.signInWithPassword({
    email: recruiter.email,
    password: "password",
  });
  const candidate = {
    first_name: "Grace",
    last_name: "Hopper",
  };

  const created = await supabase
    .from("candidates")
    .insert({ ...candidate, id: 4000, candidate_code: "UA-000999-9" })
    .select("id, candidate_code")
    .single();
  expect(created.error).toBeNull();
  expect(created.data!.id).not.toBe(4000);
  expect(created.data!.candidate_code).not.toBe("UA-000999-9");

  const moved = await supabase
    .from("candidates")
    .update({ id: 4001 })
    .eq("id", existing.id);
  expect(moved.error?.code).toBe("42501");
  // an update that repeats the id, as the app sends it, is fine
  const renamed = await supabase
    .from("candidates")
    .update({ id: existing.id, first_name: "Augusta" })
    .eq("id", existing.id);
  expect(renamed.error).toBeNull();

  const reserved = await supabase.rpc("issue_candidate_code", {
    citizenship: "UA",
  });
  expect(reserved.error?.code).toBe("42501");

  // an id the server set by hand is skipped, not collided with
  const next = Number(created.data!.candidate_code!.slice(3, 9)) + 1;
  const { data: check } = await adminSupabase.rpc("candidate_check_char", {
    prefix: "UA",
    serial: next,
  });
  const taken = `UA-${String(next).padStart(6, "0")}-${check}`;
  await adminSupabase
    .from("candidates")
    .insert({ ...candidate, candidate_code: taken });
  const after = await supabase
    .from("candidates")
    .insert(candidate)
    .select("candidate_code")
    .single();
  expect(after.error).toBeNull();
  expect(after.data!.candidate_code).not.toBe(taken);
});
