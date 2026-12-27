import { createClient } from "@supabase/supabase-js";

import {
  createRpcRecruitingMethods,
  rpcInUserTimeZone,
} from "../src/components/atomic-crm/providers/supabase/recruitingRpc";
import { test, expect, adminSupabase } from "./fixtures";
import { SCENARIOS, type Steps } from "./recruitingScenarios";

const URL = process.env.VITE_SUPABASE_URL ?? "http://127.0.0.1:54341";

const client = () =>
  createClient(URL, process.env.VITE_SB_PUBLISHABLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

const signedInClient = async (email: string) => {
  const supabase = client();
  await supabase.auth.signInWithPassword({ email, password: "password" });
  return supabase;
};

const stepsOf = (supabase: ReturnType<typeof client>): Steps =>
  createRpcRecruitingMethods(rpcInUserTimeZone(supabase)) as unknown as Steps;

const signedIn = async (email: string) => stepsOf(await signedInClient(email));

const insert = async <T = { id: number }>(
  table: string,
  rows: Record<string, unknown>[],
) => {
  const { data, error } = await adminSupabase.from(table).insert(rows).select();
  if (error) throw new Error(`${table}: ${error.message}`);
  return data as T[];
};

// Database functions only, no browser: one project is enough
test.beforeEach(({ isMobile }) => {
  test.skip(isMobile, "No user interface involved");
});

for (const scenario of SCENARIOS) {
  test(`database: ${scenario.name}`, async ({
    createStaff,
    createUnit,
    createCandidate,
  }) => {
    const staff = [];
    for (const [first_name, administrator] of [
      ["Ada", true],
      ["Olga", false],
      ["Rita", false],
    ] as const) {
      staff.push(
        await createStaff({
          first_name,
          last_name: "Recruiter",
          email: `${first_name.toLowerCase()}@agency.test`,
          password: "password",
          administrator,
        }),
      );
    }
    const [admin, owner, other] = staff;
    const unit = await createUnit({ name: "Acme", staffId: owner.id });
    const candidates = [];
    for (const first_name of ["Ann", "Bob", "Cid"]) {
      candidates.push(
        await createCandidate({
          first_name,
          last_name: "Candidate",
          staff_id: owner.id,
        }),
      );
    }
    // its own pipeline: the stages are not reset between tests
    const [pipeline] = await insert("pipelines", [{ name: scenario.name }]);
    const stages = await insert(
      "pipeline_stages",
      ["in_progress", "interview", "recommended", "declined"].map(
        (kind, position) => ({
          pipeline_id: pipeline.id,
          name: kind,
          kind,
          position,
        }),
      ),
    );
    const [vacancy] = await insert("vacancies", [
      {
        title: "Systems technician",
        unit_id: unit.id,
        pipeline_id: pipeline.id,
        staff_id: owner.id,
      },
    ]);

    const ownerClient = await signedInClient(owner.email);
    const observed = await scenario
      .run({
        owner: stepsOf(ownerClient),
        other: await signedIn(other.email),
        admin: await signedIn(admin.email),
        vacancyId: vacancy.id,
        candidates: candidates.map(({ id }) => id) as [number, number, number],
        stages: {
          applied: stages[0].id,
          interview: stages[1].id,
          recommended: stages[2].id,
          declined: stages[3].id,
        },
        staffIds: { owner: owner.id, other: other.id },
        insert: async (resource, data) =>
          (await insert(resource, [data]))[0].id,
        updateInterview: async (id, data) => {
          const { error } = await ownerClient
            .from("interviews")
            .update(data)
            .eq("id", id);
          if (error) throw new Error(error.message);
        },
        unassignVacancy: async () =>
          adminSupabase
            .from("vacancies")
            .update({ staff_id: null })
            .eq("id", vacancy.id)
            .throwOnError(),
        read: async (resource) =>
          (await adminSupabase.from(resource).select().order("id")).data!,
        deleteLetter: async (id) => {
          await adminSupabase
            .from("recommendation_letters")
            .delete()
            .eq("id", id);
        },
      })
      .finally(async () => {
        await adminSupabase.from("vacancies").delete().eq("id", vacancy.id);
        await adminSupabase.from("pipelines").delete().eq("id", pipeline.id);
      });

    expect(observed).toEqual(scenario.expected);
  });
}

test("database: a vacancy closes on the user's local date", async ({
  createStaff,
  createUnit,
}) => {
  const owner = await createStaff({
    first_name: "Olga",
    last_name: "Owner",
    email: "olga@agency.test",
    password: "password",
  });
  const unit = await createUnit({ name: "Acme", staffId: owner.id });
  const { data: pipeline } = await adminSupabase
    .from("pipelines")
    .select("id")
    .eq("is_default", true)
    .single();
  const [vacancy] = await insert("vacancies", [
    {
      title: "Systems technician",
      unit_id: unit.id,
      pipeline_id: pipeline!.id,
      staff_id: owner.id,
      // long past, so the closing date is today and not the opening date
      opened_at: "2000-01-01",
    },
  ]);
  const steps = await signedIn(owner.email);
  // UTC+14 or UTC-11: whichever is on another date than UTC right now
  const zone =
    new Date().getUTCHours() >= 10 ? "Pacific/Kiritimati" : "Pacific/Pago_Pago";
  const localDate = () =>
    new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(new Date());

  const previousZone = process.env.TZ;
  process.env.TZ = zone;
  try {
    const before = localDate();
    const { vacancy: closed } = await steps.closeVacancyAsFilled({
      vacancyId: vacancy.id,
    });
    // two dates only when the zone passes midnight during the call
    expect([before, localDate()]).toContain(closed.closed_at);
  } finally {
    if (previousZone === undefined) delete process.env.TZ;
    else process.env.TZ = previousZone;
  }
});

test("database: a failing step changes nothing, and signing in is required", async ({
  createStaff,
  createUnit,
  createCandidate,
}) => {
  const owner = await createStaff({
    first_name: "Olga",
    last_name: "Owner",
    email: "olga@agency.test",
    password: "password",
  });
  const unit = await createUnit({ name: "Acme", staffId: owner.id });
  const candidate = await createCandidate({
    first_name: "Ann",
    last_name: "Candidate",
    staff_id: owner.id,
  });
  const { data: pipeline } = await adminSupabase
    .from("pipelines")
    .select("id")
    .eq("is_default", true)
    .single();
  const [vacancy] = await insert("vacancies", [
    {
      title: "Systems technician",
      unit_id: unit.id,
      pipeline_id: pipeline!.id,
      staff_id: owner.id,
    },
  ]);
  const steps = await signedIn(owner.email);

  // the second candidate does not exist: the first one is not added either
  await expect(
    steps.addCandidatesToVacancy({
      vacancyId: vacancy.id,
      candidateIds: [candidate.id, 999_999_999],
    }),
  ).rejects.toThrow();
  const { count } = await adminSupabase
    .from("applications")
    .select("id", { count: "exact", head: true })
    .eq("vacancy_id", vacancy.id);
  expect(count).toBe(0);

  const anonymous = await client().rpc("close_vacancy", {
    p_vacancy_id: vacancy.id,
  });
  expect(anonymous.error?.code).toBe("42501");
});
