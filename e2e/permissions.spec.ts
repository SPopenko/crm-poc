import { createClient } from "@supabase/supabase-js";

import { test, expect, adminSupabase } from "./fixtures";

const client = () =>
  createClient(
    process.env.VITE_SUPABASE_URL ?? "http://127.0.0.1:54341",
    process.env.VITE_SB_PUBLISHABLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

// Database rules only, no browser: one project is enough
test("a recruiter cannot change what another recruiter works on", async ({
  isMobile,
  createSales,
  createCompany,
  createContact,
}) => {
  test.skip(isMobile, "No user interface involved");
  const owner = await createSales({
    first_name: "Olga",
    last_name: "Owner",
    email: "olga@agency.test",
    password: "password",
  });
  const other = await createSales({
    first_name: "Rita",
    last_name: "Recruiter",
    email: "rita@agency.test",
    password: "password",
  });
  const company = await createCompany({ name: "Acme", salesId: owner.id });
  const candidate = await createContact({
    first_name: "Ada",
    last_name: "Lovelace",
    sales_id: owner.id,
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
  const { data: job } = await adminSupabase
    .from("jobs")
    .insert({
      title: "Systems technician",
      company_id: company.id,
      pipeline_id: pipeline!.id,
      sales_id: owner.id,
    })
    .select("id")
    .single();
  const application = {
    job_id: job!.id,
    contact_id: candidate.id,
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
  await recruiter.from("contacts").delete().eq("id", candidate.id);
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
    ["get_domain_favicon", { domain_name: "example.com" }],
  ] as const) {
    const call = await anonymous.rpc(name, args);
    expect(call.error?.code).toBe("42501");
  }
});
