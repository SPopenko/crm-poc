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

// An account left without its invitation: a recruiter who never confirmed
const createPendingRecruiter = async (email: string) => {
  const id = crypto.randomUUID();
  await adminSupabase.from("user_invitations").insert({ user_id: id });
  const { error } = await adminSupabase.auth.admin.createUser({
    id,
    email,
    user_metadata: { first_name: "Pat", last_name: "Pending" },
  });
  expect(error).toBeNull();
};

const staffByEmail = async (email: string) =>
  (await adminSupabase.from("staff").select("*").eq("email", email).single())
    .data;

test("an invitation can be sent again only to an account nobody has used", async ({
  isMobile,
  createStaff,
}) => {
  test.skip(isMobile, "No user interface involved");
  for (const [email, administrator] of [
    ["rita@agency.test", false],
    ["ada@agency.test", true],
  ] as const) {
    await createStaff({
      first_name: "Some",
      last_name: "User",
      email,
      password: "password",
      administrator,
    });
  }
  await createPendingRecruiter("pat@agency.test");
  await createPendingRecruiter("dee@agency.test");
  await adminSupabase
    .from("staff")
    .update({ disabled: true })
    .eq("email", "dee@agency.test");

  const invite = async (as: string, email: string) => {
    const session = client();
    await session.auth.signInWithPassword({ email: as, password: "password" });
    const { error } = await session.functions.invoke("users", {
      method: "POST",
      body: {
        email,
        first_name: "Pat",
        last_name: "Invited",
        administrator: true,
        disabled: false,
      },
    });
    return error ? await error.context.json() : null;
  };

  expect(await invite("rita@agency.test", "pat@agency.test")).not.toBeNull();
  expect((await staffByEmail("pat@agency.test")).administrator).toBe(false);

  expect(await invite("ada@agency.test", "pat@agency.test")).toBeNull();
  expect(await staffByEmail("pat@agency.test")).toMatchObject({
    administrator: true,
    last_name: "Invited",
  });

  for (const email of ["rita@agency.test", "dee@agency.test"]) {
    expect(await invite("ada@agency.test", email)).toMatchObject({
      code: "email_taken",
    });
  }
  expect((await staffByEmail("dee@agency.test")).disabled).toBe(true);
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
