import { test as base, expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

export const adminSupabase = createClient(
  process.env.VITE_SUPABASE_URL ?? "http://127.0.0.1:54341",
  process.env.SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } },
);

// Values of the default `candidateStatuses` configuration list
type CandidateStatus =
  "new" | "actively-looking" | "open-to-offers" | "not-looking";

// Tables in FK-safe deletion order (children before parents)
const TABLES = [
  "interviews",
  "application_stage_changes",
  "tasks",
  "candidate_notes",
  "applications",
  "vacancies",
  "candidates",
  "units",
  "tags",
  "favicons_excluded_domains",
  "configuration",
  "staff",
  // every local submission of the public form counts against one sender
  "apply_throttle",
];

async function resetDb() {
  for (const table of TABLES) {
    // Supabase client delete need a where clause to get executed, so we use one that will match on all rows (id is not null)
    await adminSupabase.from(table).delete().not("id", "is", null);
  }

  // Delete all auth users (cascades to staff via DB trigger)
  const { data } = await adminSupabase.auth.admin.listUsers();
  await Promise.all(
    data.users.map((user) => adminSupabase.auth.admin.deleteUser(user.id)),
  );
}

async function createUser({
  email,
  password,
}: {
  email: string;
  password: string;
}) {
  const id = crypto.randomUUID();
  const { error: invitationError } = await adminSupabase
    .from("user_invitations")
    .insert({ user_id: id });

  if (invitationError) {
    throw new Error(`Failed to create user: ${invitationError.message}`);
  }

  const { data, error } = await adminSupabase.auth.admin.createUser({
    id,
    email,
    password,
    email_confirm: true,
  });

  if (error) {
    throw new Error(`Failed to create user: ${error.message}`);
  }

  return data.user;
}

async function createStaff({
  first_name,
  last_name,
  email,
  password,
  administrator = false,
}: {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  administrator?: boolean;
}) {
  const user = await createUser({ email, password });

  const { data, error } = await adminSupabase
    .from("staff")
    .update({ first_name, last_name, administrator })
    .eq("user_id", user.id)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to create staff: ${error.message}`);
  }

  return data;
}

async function createNotes({
  candidateId,
  staffId,
  notes,
}: {
  candidateId: string | number;
  staffId: string | number;
  notes: {
    text: string;
    date?: string;
    status?: CandidateStatus;
  }[];
}) {
  if (notes.length === 0) return;

  const { error } = await adminSupabase.from("candidate_notes").insert(
    notes.map(({ text, date, status = "new" }) => ({
      candidate_id: candidateId,
      staff_id: staffId,
      text,
      date,
      status,
    })),
  );

  if (error) {
    throw new Error(`Failed to create notes: ${error.message}`);
  }
}

async function createUnit({
  name,
  staffId,
}: {
  name: string;
  staffId: string | number;
}) {
  const { data, error } = await adminSupabase
    .from("units")
    .insert({ name, staff_id: staffId })
    .select("id")
    .single();

  if (error) {
    throw new Error(`Failed to create unit: ${error.message}`);
  }

  return data;
}

async function createCandidate({
  first_name,
  last_name,
  title = "",
  current_company,
  staff_id,
  notes = [],
}: {
  first_name: string;
  last_name: string;
  title?: string;
  current_company?: string;
  staff_id: string | number;
  notes?: {
    text: string;
    date?: string;
    status?: CandidateStatus;
  }[];
}) {
  const { data, error } = await adminSupabase
    .from("candidates")
    .insert({
      first_name,
      last_name,
      title,
      current_company,
      staff_id,
      first_seen: new Date().toISOString(),
      last_seen: new Date().toISOString(),
      tags: [],
      gender: "unknown",
      status: "new",
      background: "",
      email_jsonb: [],
      phone_jsonb: [],
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(`Failed to create candidate: ${error.message}`);
  }

  await createNotes({
    candidateId: data.id,
    staffId: staff_id,
    notes,
  });

  return data;
}

// Both the desktop sidebar and the mobile bottom bar expose navigation as links,
// so they are announced as links on every viewport.
const getMenuMethod = ({ page }: { page: Page }) => ({
  goToDashboard: async () => {
    await page.getByRole("link", { name: "Dashboard" }).click();
    await page.waitForLoadState("networkidle");
  },
  goToCandidates: async () => {
    await page.getByRole("link", { name: "Candidates" }).click();
    await page.waitForLoadState("networkidle");
  },
});

const dismissToast = async (page: Page, content: string) => {
  await expect(page.getByText(content)).toBeVisible();
  await page.getByLabel("Close toast").first().click();
  // Since we are in optimistic UI, dismissing the toast trigger the request to the api linked to the toast message
  await page.waitForLoadState("networkidle");
};

export const test = base.extend<{
  resetDb: void;
  createUser: typeof createUser;
  createStaff: typeof createStaff;
  createUnit: typeof createUnit;
  createCandidate: typeof createCandidate;
  createNotes: typeof createNotes;
  menu: ReturnType<typeof getMenuMethod>;
  dismissToast: (content: string) => Promise<void>;
}>({
  resetDb: [
    // The first argument to a Playwright fixture function must use object destructuring ({}) — _ is not allowed.
    // Playwright uses this to statically analyze which fixtures are requested.
    // eslint-disable-next-line no-empty-pattern
    async ({}, use) => {
      await resetDb();
      await use();
    },
    { auto: true },
  ],
  // eslint-disable-next-line no-empty-pattern
  createUser: async ({}, cb) => {
    await cb(createUser);
  },
  // eslint-disable-next-line no-empty-pattern
  createStaff: async ({}, cb) => {
    await cb(createStaff);
  },
  // eslint-disable-next-line no-empty-pattern
  createUnit: async ({}, cb) => {
    await cb(createUnit);
  },
  // eslint-disable-next-line no-empty-pattern
  createCandidate: async ({}, cb) => {
    await cb(createCandidate);
  },
  // eslint-disable-next-line no-empty-pattern
  createNotes: async ({}, cb) => {
    await cb(createNotes);
  },
  // The app opens in Ukrainian by default; the specs assert English labels.
  page: async ({ page }, cb) => {
    await page.addInitScript(() =>
      window.localStorage.setItem("RaStoreCRM.locale", '"en"'),
    );
    await cb(page);
  },
  menu: async ({ page }, cb) => {
    await cb(getMenuMethod({ page }));
  },
  dismissToast: async ({ page }, cb) => {
    await cb((content: string) => dismissToast(page, content));
  },
});

export { expect };
