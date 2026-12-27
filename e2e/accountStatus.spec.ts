import { createClient } from "@supabase/supabase-js";

import { test, expect, adminSupabase } from "./fixtures";

const client = () =>
  createClient(
    process.env.VITE_SUPABASE_URL ?? "http://127.0.0.1:54341",
    process.env.VITE_SB_PUBLISHABLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

// Database and function rules only, no browser: one project is enough
test("a disabled user loses access with a session that is still open", async ({
  isMobile,
  createStaff,
  createCandidate,
}) => {
  test.skip(isMobile, "No user interface involved");
  const admin = await createStaff({
    first_name: "Ada",
    last_name: "Admin",
    email: "ada@agency.test",
    password: "password",
    administrator: true,
  });
  await createCandidate({
    first_name: "Carl",
    last_name: "Candidate",
    staff_id: admin.id,
  });
  const session = client();
  await session.auth.signInWithPassword({
    email: "ada@agency.test",
    password: "password",
  });
  expect((await session.from("candidates").select("id")).data).toHaveLength(1);

  await adminSupabase
    .from("staff")
    .update({ disabled: true })
    .eq("id", admin.id);

  expect((await session.from("candidates").select("id")).data).toEqual([]);
  expect((await session.rpc("is_admin")).data).toBe(false);
  expect(
    (await session.from("tags").insert({ name: "x", color: "#fff" })).error,
  ).not.toBeNull();
  expect(
    (await session.storage.from("attachments").upload("x.txt", "x")).error,
  ).not.toBeNull();
  const { error } = await session.functions.invoke("users", {
    method: "PATCH",
    body: { staff_id: admin.id, disabled: false },
  });
  expect(error).not.toBeNull();
});

test("the users function applies the account rules", async ({
  isMobile,
  createStaff,
}) => {
  test.skip(isMobile, "No user interface involved");
  const recruiter = await createStaff({
    first_name: "Rita",
    last_name: "Recruiter",
    email: "rita@agency.test",
    password: "password",
  });
  await createStaff({
    first_name: "Ada",
    last_name: "Admin",
    email: "ada@agency.test",
    password: "password",
    administrator: true,
  });
  const signIn = async (email: string) => {
    const session = client();
    await session.auth.signInWithPassword({ email, password: "password" });
    return session;
  };
  const rita = await signIn("rita@agency.test");
  const ada = await signIn("ada@agency.test");

  const ownEmail = await rita.functions.invoke("users", {
    method: "PATCH",
    body: { staff_id: recruiter.id, email: "new@agency.test" },
  });
  expect(ownEmail.error).not.toBeNull();

  const created = await ada.functions.invoke("users", {
    method: "POST",
    body: {
      email: "dan@agency.test",
      first_name: "Dan",
      last_name: "Disabled",
      disabled: true,
      administrator: false,
    },
  });
  expect(created.error).toBeNull();
  const { data } = await adminSupabase.auth.admin.getUserById(
    created.data.data.user_id,
  );
  expect(data.user).toMatchObject({ banned_until: expect.any(String) });

  // A partial update leaves the flags as they are
  const renamed = await ada.functions.invoke("users", {
    method: "PATCH",
    body: { staff_id: created.data.data.id, first_name: "Daniel" },
  });
  expect(renamed.data.data).toMatchObject({
    first_name: "Daniel",
    disabled: true,
    administrator: false,
  });
});
