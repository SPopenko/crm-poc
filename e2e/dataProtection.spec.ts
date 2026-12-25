import { createClient } from "@supabase/supabase-js";

import { adminSupabase, expect, test } from "./fixtures";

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
    createSales,
    createContact,
  }) => {
    test.skip(isMobile, "Access rules do not depend on the screen size");
    const recruiter = await createSales({
      first_name: "Rita",
      last_name: "Recruiter",
      email: "rita@doe.com",
      password: "password",
    });
    const candidate = await createContact({
      first_name: "Ricky",
      last_name: "Rice",
      sales_id: recruiter.id,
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
      .from("contacts")
      .update({ document_number: "AB123456", first_name: "Rick" })
      .eq("id", candidate.id);
    const history = await adminSupabase
      .from("audit_log")
      .select("field, new_value")
      .eq("entity", "contact")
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
    createSales,
    createContact,
  }) => {
    test.skip(isMobile, "Access rules do not depend on the screen size");
    const admin = await createSales({
      first_name: "Ada",
      last_name: "Admin",
      email: "ada@doe.com",
      password: "password",
      administrator: true,
    });
    const candidate = await createContact({
      first_name: "Ricky",
      last_name: "Rice",
      sales_id: admin.id,
    });
    const name = `0.${Date.now()}.txt`;
    const bucket = adminSupabase.storage.from("attachments");
    await bucket.upload(name, "cv", { contentType: "text/plain" });
    await adminSupabase
      .from("contacts")
      .update({
        resume: { path: name, src: bucket.getPublicUrl(name).data.publicUrl },
      })
      .eq("id", candidate.id);
    const client = await signedInClient("ada@doe.com");

    await client.from("contacts").delete().eq("id", candidate.id);

    await expect
      .poll(
        async () => (await bucket.list("", { search: name })).data?.length,
        {
          timeout: 20000,
        },
      )
      .toBe(0);
  });
});
