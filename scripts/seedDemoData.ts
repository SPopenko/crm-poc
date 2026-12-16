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
 * - Pipelines, stages and job types are not inserted: the recruiting migration
 *   seeds them, and generated records are mapped onto them by name.
 * - Recruiters become auth users (invited like the users edge function does)
 *   with a random password. When the project has no user yet, the generated
 *   administrator is created with SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD.
 *   When it already has users, the first administrator stands in for it.
 * - Candidate IDs are not copied: the database issues them on insert.
 * - It refuses to run on a project that already has jobs, so it never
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

const findSaleIdByEmail = async (supabase: SupabaseClient, email: string) => {
  const { data } = await supabase
    .from("sales")
    .select("id")
    .eq("email", email)
    .maybeSingle();
  return data?.id as number | undefined;
};

const createUser = async (
  supabase: SupabaseClient,
  sale: Db["sales"][number],
  email: string,
  password: string,
) => {
  const existing = await findSaleIdByEmail(supabase, email);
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
    user_metadata: { first_name: sale.first_name, last_name: sale.last_name },
  });
  if (error) fail(`creating user ${email}: ${error.message}`);
  const saleId =
    (await findSaleIdByEmail(supabase, email)) ??
    fail(`no sale was created for ${email}`);
  if (sale.avatar) {
    await supabase
      .from("sales")
      .update({ avatar: sale.avatar })
      .eq("id", saleId);
  }
  return saleId;
};

const seedSales = async (supabase: SupabaseClient, db: Db): Promise<IdMap> => {
  const ids: IdMap = new Map();
  const { data: admins } = await supabase
    .from("sales")
    .select("id")
    .eq("administrator", true)
    .order("id")
    .limit(1);
  for (const sale of db.sales) {
    if (sale.administrator && admins?.length) {
      ids.set(key(sale.id), admins[0].id as number);
      continue;
    }
    if (sale.administrator) {
      const password =
        env("SEED_ADMIN_PASSWORD") ??
        (isLocal ? "password" : fail("set SEED_ADMIN_PASSWORD"));
      const email = env("SEED_ADMIN_EMAIL") ?? sale.email;
      ids.set(key(sale.id), await createUser(supabase, sale, email, password));
      continue;
    }
    // example.com never delivers, unlike the faker-generated domains
    const email = `${sale.first_name}.${sale.last_name}@example.com`
      .toLowerCase()
      .replace(/[^a-z0-9.@]/g, "");
    ids.set(
      key(sale.id),
      await createUser(supabase, sale, email, randomUUID()),
    );
  }
  log(`seed: ${db.sales.length} sales`);
  return ids;
};

/** Generated pipelines, stages and job types, mapped by name onto the migration's. */
const mapPipelines = async (supabase: SupabaseClient, db: Db) => {
  const [pipelines, stages, jobTypes] = await Promise.all([
    supabase.from("pipelines").select("id, name"),
    supabase.from("pipeline_stages").select("id, name, pipeline_id"),
    supabase.from("job_types").select("id, name"),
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
  const jobTypeIdByName = new Map(
    (jobTypes.data ?? []).map((row) => [row.name as string, row.id as number]),
  );
  const jobTypeIds: IdMap = new Map(
    db.job_types.map((jobType) => [
      key(jobType.id),
      jobTypeIdByName.get(jobType.name) ??
        fail(`job type "${jobType.name}" is missing, run the migrations`),
    ]),
  );
  return { pipelineIds, stageIds, jobTypeIds };
};

const main = async () => {
  if (!serviceKey) {
    fail("set SUPABASE_SERVICE_ROLE_KEY (see `npx supabase status`)");
  }
  const supabase = createClient(url, serviceKey!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { count, error } = await supabase
    .from("jobs")
    .select("id", { count: "exact", head: true });
  if (error) fail(`cannot read jobs: ${error.message}`);
  if (count && !force) {
    fail(`${url} already has ${count} jobs; pass --force to seed anyway`);
  }

  log(`seed: seeding ${url}`);
  const db = generateData();
  const columns = await getColumns();
  const insert = (table: string, rows: Row[], transform: (row: Row) => Row) =>
    insertAll(supabase, columns, table, rows, transform);

  const salesIds = await seedSales(supabase, db);
  const { pipelineIds, stageIds, jobTypeIds } = await mapPipelines(
    supabase,
    db,
  );
  const sale = (id: unknown) => remap(salesIds, id, "sale");
  const stage = (id: unknown) => remap(stageIds, id, "stage");

  const tagIds = await insert(
    "tags",
    db.tags as unknown as Row[],
    (row) => row,
  );
  const companyIds = await insert(
    "companies",
    db.companies as unknown as Row[],
    (row) => ({ ...row, sales_id: sale(row.sales_id) }),
  );
  const contactIds = await insert(
    "contacts",
    db.contacts as unknown as Row[],
    (row) => ({
      ...row,
      company_id: remap(companyIds, row.company_id, "company"),
      sales_id: sale(row.sales_id),
      // The database trigger issues the candidate ID, so the sequences advance.
      candidate_code: undefined,
      tags: ((row.tags as unknown[]) ?? []).map((id) =>
        remap(tagIds, id, "tag"),
      ),
    }),
  );
  const contact = (id: unknown) => remap(contactIds, id, "contact");
  const contactPointIds = await insert(
    "unit_contact_points",
    db.unit_contact_points as unknown as Row[],
    (row) => ({
      ...row,
      company_id: remap(companyIds, row.company_id, "company"),
    }),
  );
  const jobIds = await insert("jobs", db.jobs as unknown as Row[], (row) => ({
    ...row,
    company_id: remap(companyIds, row.company_id, "company"),
    job_type_id: remap(jobTypeIds, row.job_type_id, "job type"),
    pipeline_id: remap(pipelineIds, row.pipeline_id, "pipeline"),
    hiring_manager_id: contact(row.hiring_manager_id),
    decision_maker_id: remap(
      contactPointIds,
      row.decision_maker_id,
      "contact point",
    ),
    sales_id: sale(row.sales_id),
  }));
  const applicationIds = await insert(
    "applications",
    db.applications as unknown as Row[],
    (row) => ({
      ...row,
      job_id: remap(jobIds, row.job_id, "job"),
      contact_id: contact(row.contact_id),
      stage_id: stage(row.stage_id),
      submitted_by: sale(row.submitted_by),
      sales_id: sale(row.sales_id),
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
      sales_id: sale(row.sales_id),
    }),
  );
  await insert("interviews", db.interviews as unknown as Row[], (row) => ({
    ...row,
    application_id: application(row.application_id),
    stage_id: stage(row.stage_id),
    sales_id: sale(row.sales_id),
  }));
  const offerIds = await insert(
    "offers",
    db.offers as unknown as Row[],
    (row) => ({
      ...row,
      application_id: application(row.application_id),
      sales_id: sale(row.sales_id),
    }),
  );
  await insert("placements", db.placements as unknown as Row[], (row) => ({
    ...row,
    application_id: application(row.application_id),
    job_id: remap(jobIds, row.job_id, "job"),
    contact_id: contact(row.contact_id),
    company_id: remap(companyIds, row.company_id, "company"),
    offer_id: remap(offerIds, row.offer_id, "offer"),
    sales_id: sale(row.sales_id),
  }));
  await insert(
    "contact_notes",
    db.contact_notes as unknown as Row[],
    (row) => ({
      ...row,
      contact_id: contact(row.contact_id),
      application_id: application(row.application_id),
      sales_id: sale(row.sales_id),
    }),
  );
  await insert("tasks", db.tasks as unknown as Row[], (row) => ({
    ...row,
    contact_id: contact(row.contact_id),
    application_id: application(row.application_id),
    sales_id: sale(row.sales_id),
  }));
  log("seed: done");
};

main().catch((error: unknown) =>
  fail(error instanceof Error ? error.message : String(error)),
);
