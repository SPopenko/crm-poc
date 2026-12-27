/**
 * Seeds a Supabase project with the same recruiting demo data as the FakeRest
 * demo (src/components/atomic-crm/providers/fakerest/dataGenerator), for visual
 * checks on the local stack or on a cloud project.
 *
 * Run it with `make seed-demo` (local stack, key read from `npx supabase
 * status`) or, for another project:
 *
 *   SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=<key> \
 *   SEED_ADMIN_PASSWORD=<password> make seed-demo
 *
 * - Pipelines, stages and vacancy types are not inserted: the recruiting migration
 *   seeds them, and generated records are mapped onto them by name.
 * - Recruiters become auth users (invited like the users edge function does)
 *   with a random password. When the project has no user yet, the generated
 *   administrator is created with SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD.
 *   When it already has users, the first administrator stands in for it.
 * - Candidate IDs are not copied: the database issues them on insert.
 * - It refuses to run on a project that already has vacancies, so it never
 *   duplicates data. Pass --force to seed anyway.
 */
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import generateData from "../src/components/atomic-crm/providers/fakerest/dataGenerator";
import type { Db } from "../src/components/atomic-crm/providers/fakerest/dataGenerator/types";

type Row = Record<string, unknown>;
type IdMap = Map<string, number>;

const LOCAL_URL = "http://127.0.0.1:54321";
const BATCH_SIZE = 200;

const env = (name: string) => process.env[name]?.trim() || undefined;

// Deliberately not VITE_SUPABASE_URL: a shell set up for the cloud project
// must not get seeded by a bare `make seed-demo`.
const url = env("SUPABASE_URL") ?? LOCAL_URL;
const isLocal = /127\.0\.0\.1|localhost/.test(url);

/** The local stack's service role key, as `npx supabase status` prints it. */
const getLocalServiceKey = () => {
  try {
    const status = execSync("npx supabase status -o env", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
    return status.match(/^SERVICE_ROLE_KEY="(.+)"$/m)?.[1];
  } catch {
    return undefined;
  }
};

const serviceKey =
  env("SUPABASE_SERVICE_ROLE_KEY") ??
  env("SERVICE_ROLE_KEY") ??
  (isLocal ? getLocalServiceKey() : undefined);
const force = process.argv.includes("--force");

const log = (message: string) => process.stdout.write(`${message}\n`);

const fail = (message: string): never => {
  console.error(`seed: ${message}`);
  process.exit(1);
};

const key = (id: unknown) => String(id);

/** Columns of every table and view, read from the PostgREST OpenAPI schema. */
const getColumns = async (): Promise<Map<string, Set<string>>> => {
  const response = await fetch(`${url}/rest/v1/`, {
    headers: { apikey: serviceKey!, Authorization: `Bearer ${serviceKey}` },
  });
  if (!response.ok) {
    fail(`cannot read the API schema (${response.status})`);
  }
  const spec = (await response.json()) as {
    definitions: Record<string, { properties?: Record<string, unknown> }>;
  };
  return new Map(
    Object.entries(spec.definitions).map(([table, definition]) => [
      table,
      new Set(Object.keys(definition.properties ?? {})),
    ]),
  );
};

const remap = (map: IdMap, id: unknown, label: string) => {
  if (id == null) return null;
  const mapped = map.get(key(id));
  if (mapped === undefined) {
    fail(`no ${label} for generated id ${key(id)}`);
  }
  return mapped;
};

const insertAll = async (
  supabase: SupabaseClient,
  columns: Map<string, Set<string>>,
  table: string,
  rows: Row[],
  transform: (row: Row) => Row,
): Promise<IdMap> => {
  const tableColumns = columns.get(table) ?? fail(`unknown table ${table}`);
  const ids: IdMap = new Map();
  for (let start = 0; start < rows.length; start += BATCH_SIZE) {
    const batch = rows.slice(start, start + BATCH_SIZE);
    const payload = batch.map((row) => {
      const transformed = transform(row);
      return Object.fromEntries(
        Object.entries(transformed).filter(
          ([column, value]) =>
            column !== "id" && tableColumns.has(column) && value !== undefined,
        ),
      );
    });
    const { data, error } = await supabase
      .from(table)
      .insert(payload)
      .select("id");
    if (error || !data) {
      fail(`inserting ${table}: ${error?.message ?? "no data returned"}`);
    }
    // PostgREST returns inserted rows in the order they were sent
    data!.forEach((inserted, index) =>
      ids.set(key(batch[index].id), inserted.id as number),
    );
  }
  log(`seed: ${rows.length} ${table}`);
  return ids;
};

const findStaffMemberIdByEmail = async (
  supabase: SupabaseClient,
  email: string,
) => {
  const { data } = await supabase
    .from("staff")
    .select("id")
    .eq("email", email)
    .maybeSingle();
  return data?.id as number | undefined;
};

const createUser = async (
  supabase: SupabaseClient,
  staffMember: Db["staff"][number],
  email: string,
  password: string,
) => {
  const existing = await findStaffMemberIdByEmail(supabase, email);
  if (existing !== undefined) return existing;
  const id = randomUUID();
  const { error: invitationError } = await supabase
    .from("user_invitations")
    .insert({ user_id: id });
  if (invitationError) fail(`inviting ${email}: ${invitationError.message}`);
  const { error } = await supabase.auth.admin.createUser({
    id,
    email,
    password,
    email_confirm: true,
    user_metadata: {
      first_name: staffMember.first_name,
      last_name: staffMember.last_name,
    },
  });
  if (error) fail(`creating user ${email}: ${error.message}`);
  const staffMemberId =
    (await findStaffMemberIdByEmail(supabase, email)) ??
    fail(`no staff member was created for ${email}`);
  if (staffMember.avatar) {
    await supabase
      .from("staff")
      .update({ avatar: staffMember.avatar })
      .eq("id", staffMemberId);
  }
  return staffMemberId;
};

const seedStaff = async (supabase: SupabaseClient, db: Db): Promise<IdMap> => {
  const ids: IdMap = new Map();
  const { data: admins } = await supabase
    .from("staff")
    .select("id")
    .eq("administrator", true)
    .order("id")
    .limit(1);
  for (const staffMember of db.staff) {
    if (staffMember.administrator && admins?.length) {
      ids.set(key(staffMember.id), admins[0].id as number);
      continue;
    }
    if (staffMember.administrator) {
      const password =
        env("SEED_ADMIN_PASSWORD") ??
        (isLocal ? "password" : fail("set SEED_ADMIN_PASSWORD"));
      // The generated address is on a real domain: only fine on a local stack
      const email =
        env("SEED_ADMIN_EMAIL") ??
        (isLocal ? staffMember.email : fail("set SEED_ADMIN_EMAIL"));
      ids.set(
        key(staffMember.id),
        await createUser(supabase, staffMember, email, password),
      );
      continue;
    }
    // example.com never delivers, unlike the faker-generated domains
    const email =
      `${staffMember.first_name}.${staffMember.last_name}@example.com`
        .toLowerCase()
        .replace(/[^a-z0-9.@]/g, "");
    ids.set(
      key(staffMember.id),
      await createUser(supabase, staffMember, email, randomUUID()),
    );
  }
  log(`seed: ${db.staff.length} staff`);
  return ids;
};

/** Generated pipelines and stages, mapped by name onto the migration's. */
const mapPipelines = async (supabase: SupabaseClient, db: Db) => {
  const [pipelines, stages] = await Promise.all([
    supabase.from("pipelines").select("id, name"),
    supabase.from("pipeline_stages").select("id, name, pipeline_id"),
  ]);
  const pipelineIdByName = new Map(
    (pipelines.data ?? []).map((row) => [row.name as string, row.id as number]),
  );
  const pipelineIds: IdMap = new Map(
    db.pipelines.map((pipeline) => [
      key(pipeline.id),
      pipelineIdByName.get(pipeline.name) ??
        fail(`pipeline "${pipeline.name}" is missing, run the migrations`),
    ]),
  );
  const stageIdByName = new Map(
    (stages.data ?? []).map((row) => [
      `${row.pipeline_id}/${row.name}`,
      row.id as number,
    ]),
  );
  const stageIds: IdMap = new Map(
    db.pipeline_stages.map((stage) => [
      key(stage.id),
      stageIdByName.get(
        `${pipelineIds.get(key(stage.pipeline_id))}/${stage.name}`,
      ) ?? fail(`stage "${stage.name}" is missing, run the migrations`),
    ]),
  );
  return { pipelineIds, stageIds };
};

const main = async () => {
  if (!serviceKey) {
    fail("set SUPABASE_SERVICE_ROLE_KEY (see `npx supabase status`)");
  }
  const supabase = createClient(url, serviceKey!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { count, error } = await supabase
    .from("vacancies")
    .select("id", { count: "exact", head: true });
  if (error) fail(`cannot read vacancies: ${error.message}`);
  if (count && !force) {
    fail(`${url} already has ${count} vacancies; pass --force to seed anyway`);
  }

  log(`seed: seeding ${url}`);
  const db = generateData();
  const columns = await getColumns();
  const insert = (table: string, rows: Row[], transform: (row: Row) => Row) =>
    insertAll(supabase, columns, table, rows, transform);

  const staffIds = await seedStaff(supabase, db);
  const { pipelineIds, stageIds } = await mapPipelines(supabase, db);
  const staffMember = (id: unknown) => remap(staffIds, id, "staffMember");
  const stage = (id: unknown) => remap(stageIds, id, "stage");

  const tagIds = await insert(
    "tags",
    db.tags as unknown as Row[],
    (row) => row,
  );
  const unitIds = await insert(
    "units",
    db.units as unknown as Row[],
    (row) => ({ ...row, staff_id: staffMember(row.staff_id) }),
  );
  const candidateIds = await insert(
    "candidates",
    db.candidates as unknown as Row[],
    (row) => ({
      ...row,
      unit_id: remap(unitIds, row.unit_id, "unit"),
      staff_id: staffMember(row.staff_id),
      // The database trigger issues the candidate ID, so the sequences advance.
      candidate_code: undefined,
      tags: ((row.tags as unknown[]) ?? []).map((id) =>
        remap(tagIds, id, "tag"),
      ),
    }),
  );
  const candidate = (id: unknown) => remap(candidateIds, id, "candidate");
  const contactPointIds = await insert(
    "unit_contact_points",
    db.unit_contact_points as unknown as Row[],
    (row) => ({
      ...row,
      unit_id: remap(unitIds, row.unit_id, "unit"),
    }),
  );
  const vacancyIds = await insert(
    "vacancies",
    db.vacancies as unknown as Row[],
    (row) => ({
      ...row,
      unit_id: remap(unitIds, row.unit_id, "unit"),
      pipeline_id: remap(pipelineIds, row.pipeline_id, "pipeline"),
      decision_maker_id: remap(
        contactPointIds,
        row.decision_maker_id,
        "contact point",
      ),
      staff_id: staffMember(row.staff_id),
    }),
  );
  const applicationIds = await insert(
    "applications",
    db.applications as unknown as Row[],
    (row) => ({
      ...row,
      vacancy_id: remap(vacancyIds, row.vacancy_id, "vacancy"),
      candidate_id: candidate(row.candidate_id),
      stage_id: stage(row.stage_id),
      submitted_by: staffMember(row.submitted_by),
      staff_id: staffMember(row.staff_id),
    }),
  );
  const application = (id: unknown) => remap(applicationIds, id, "application");
  await insert(
    "application_stage_changes",
    db.application_stage_changes as unknown as Row[],
    (row) => ({
      ...row,
      application_id: application(row.application_id),
      from_stage_id: stage(row.from_stage_id),
      to_stage_id: stage(row.to_stage_id),
      staff_id: staffMember(row.staff_id),
    }),
  );
  await insert("interviews", db.interviews as unknown as Row[], (row) => ({
    ...row,
    application_id: application(row.application_id),
    stage_id: stage(row.stage_id),
    staff_id: staffMember(row.staff_id),
  }));
  await insert(
    "candidate_notes",
    db.candidate_notes as unknown as Row[],
    (row) => ({
      ...row,
      candidate_id: candidate(row.candidate_id),
      application_id: application(row.application_id),
      staff_id: staffMember(row.staff_id),
    }),
  );
  await insert("tasks", db.tasks as unknown as Row[], (row) => ({
    ...row,
    candidate_id: candidate(row.candidate_id),
    application_id: application(row.application_id),
    staff_id: staffMember(row.staff_id),
  }));
  log("seed: done");
};

main().catch((error: unknown) =>
  fail(error instanceof Error ? error.message : String(error)),
);
