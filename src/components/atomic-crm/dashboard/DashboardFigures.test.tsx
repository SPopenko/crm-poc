import { QueryClient } from "@tanstack/react-query";
import { addDays, setHours, startOfDay, subDays } from "date-fns";
import { CoreAdminContext, type DataProvider } from "ra-core";
import { MemoryRouter } from "react-router";
import { render } from "vitest-browser-react";

import {
  buildCandidate,
  buildUnit,
  createCrmDb,
  createTestAuthProvider,
} from "@/test/StoryWrapper";
import { DataImportProvider } from "../dataImport/DataImportProvider";
import { testI18nProvider } from "../providers/commons/i18nProvider";
import { createDataProvider } from "../providers/fakerest";
import type { Db } from "../providers/fakerest/dataGenerator/types";
import { Dashboard } from "./Dashboard";
import { MobileDashboard } from "./MobileDashboard";
import { weekRange } from "./dashboardMetrics";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

const INTERVIEW = 5;
const DECLINED = 7;

const now = new Date();
const weekStart = weekRange(now).start.toISOString();
const thisWeek = setHours(startOfDay(weekRange(now).start), 12).toISOString();
const upcoming = setHours(addDays(startOfDay(now), 1), 10).toISOString();
const longAgo = subDays(now, 20).toISOString();

const vacancy = (id: number, status: string) => ({
  id,
  title: `Vacancy ${id}`,
  unit_id: 1,
  pipeline_id: 1,
  status,
  openings: 1,
  skills: [],
  staff_id: 0,
  opened_at: longAgo,
});

const application = (id: number, vacancyId: number, stageId: number) => ({
  id,
  vacancy_id: vacancyId,
  candidate_id: id,
  stage_id: stageId,
  stage_entered_at: longAgo,
  index: 0,
});

const interview = (
  id: number,
  applicationId: number,
  at: string,
  status = "scheduled",
) => ({
  id,
  application_id: applicationId,
  scheduled_at: at,
  duration_minutes: 60,
  format: "video",
  status,
});

// Interviews left scheduled by a decline or a close that predate their rules
const data = {
  units: [buildUnit({ id: 1 })],
  candidates: ["Ann", "Dan", "Cam"].map((first_name, index) =>
    buildCandidate({ id: index + 1, first_name, last_name: "Test" }),
  ),
  vacancies: [vacancy(1, "active"), vacancy(2, "filled")],
  applications: [
    application(1, 1, INTERVIEW),
    application(2, 1, DECLINED),
    application(3, 2, INTERVIEW),
  ],
  interviews: [
    interview(1, 1, upcoming),
    interview(2, 2, upcoming),
    interview(3, 3, upcoming),
    interview(4, 2, thisWeek, "completed"),
    interview(5, 1, thisWeek, "cancelled"),
    // past and not logged yet: declined, then closed
    interview(6, 2, weekStart),
    interview(7, 3, weekStart),
  ],
} as unknown as Partial<Db>;

/** The FakeRest provider, whose reads of the `failing` resources fail */
const renderDashboard = (
  failing: Set<string>,
  { db = data, Component = Dashboard } = {},
) => {
  const base = createDataProvider({
    db: createCrmDb(structuredClone(db)),
    latency: 0,
    silent: true,
  });
  const dataProvider: DataProvider = {
    ...base,
    getList: (resource, params) =>
      failing.has(resource)
        ? Promise.reject(new Error("Network error"))
        : base.getList(resource, params),
  };
  return render(
    <MemoryRouter>
      <CoreAdminContext
        dataProvider={dataProvider}
        authProvider={createTestAuthProvider()}
        i18nProvider={testI18nProvider}
        queryClient={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <DataImportProvider>
          <Component />
        </DataImportProvider>
      </CoreAdminContext>
    </MemoryRouter>,
  );
};

const block = async (
  screen: Awaited<ReturnType<typeof renderDashboard>>,
  name: string,
) => screen.getByRole("region", { name });

describe("Dashboard figures", () => {
  it("leaves out declined and closed-vacancy work, but not interviews held", async () => {
    const screen = await renderDashboard(new Set());
    const interviews = await block(screen, "Upcoming interviews");
    const health = await block(screen, "Pipeline health");

    await expect.element(interviews.getByText("Ann Test")).toBeVisible();
    await expect
      .element(interviews.getByText("Dan Test"))
      .not.toBeInTheDocument();
    await expect
      .element(interviews.getByText("Cam Test"))
      .not.toBeInTheDocument();
    // Dan's held one, the two past unlogged ones, and Ann's upcoming one
    const weekly = weekRange(now).end >= new Date(upcoming) ? 4 : 3;
    await expect
      .poll(() => health.element().textContent)
      .toContain(`${weekly}Interviews this week`);
    expect(health.element().textContent).toContain("1Active applications");
    expect(health.element().textContent).toContain("1Stuck over 7 days");

    await health.getByRole("button", { name: /Stuck over 7 days/ }).click();
    const stuck = screen.getByRole("list", { name: "Stuck over 7 days" });
    await expect.element(stuck.getByText(/Ann Test/)).toBeVisible();
    await expect.element(stuck.getByText(/Cam Test/)).not.toBeInTheDocument();
  });

  it.each([
    { name: "desktop", Component: Dashboard },
    { name: "mobile", Component: MobileDashboard },
  ])(
    "shows an error, not the first steps, on $name until a retry succeeds",
    async ({ Component }) => {
      const failing = new Set(["vacancies", "candidates"]);
      const screen = await renderDashboard(failing, { db: {}, Component });

      await expect.element(screen.getByRole("alert")).toBeVisible();
      await expect
        .element(screen.getByText("Could not load this data"))
        .toBeVisible();
      await expect
        .element(screen.getByRole("heading", { name: "What's next?" }))
        .not.toBeInTheDocument();

      failing.clear();
      await screen.getByRole("button", { name: "Retry" }).click();

      await expect
        .element(screen.getByRole("heading", { name: "What's next?" }))
        .toBeVisible();
    },
  );

  it("does not show the first steps of a new account without its units", async () => {
    const failing = new Set(["units"]);
    const screen = await renderDashboard(failing, {
      db: { units: [buildUnit({ id: 1 })] },
    });

    await expect.element(screen.getByRole("alert")).toBeVisible();
    await expect
      .element(screen.getByRole("heading", { name: "What's next?" }))
      .not.toBeInTheDocument();

    failing.clear();
    await screen.getByRole("button", { name: "Retry" }).click();

    await expect.element(screen.getByText("1/3 done")).toBeVisible();
  });

  it("shows a dash for a failed figure and reloads it", async () => {
    const failing = new Set(["recommendation_letters_summary"]);
    const screen = await renderDashboard(failing);
    const health = await block(screen, "Pipeline health");

    await expect
      .poll(() => health.element().textContent)
      .toContain("—Letters issued this week");
    expect(health.element().textContent).toContain("1Active applications");

    failing.clear();
    await health.getByRole("button", { name: "Retry" }).click();

    await expect
      .poll(() => health.element().textContent)
      .toContain("0Letters issued this week");
  });

  it.each([
    {
      name: "Upcoming interviews",
      resource: "interviews_summary",
      empty: "No upcoming interviews",
      loaded: "Ann Test",
    },
    {
      name: "Open vacancies",
      resource: "vacancies_summary",
      empty: "No open vacancies",
      loaded: /Vacancy 1 · Acme/,
    },
    {
      name: "Recent recommendations (last 90 days)",
      resource: "applications_summary",
      empty: "No recommendations in the last 90 days",
      loaded: "No recommendations in the last 90 days",
    },
  ])(
    "shows an error in $name, and its content after a retry",
    async ({ name, resource, empty, loaded }) => {
      const failing = new Set([resource]);
      const screen = await renderDashboard(failing);
      const region = await block(screen, name);

      await expect.element(region.getByRole("alert")).toBeVisible();
      await expect.element(region.getByText(empty)).not.toBeInTheDocument();

      failing.clear();
      await region.getByRole("button", { name: "Retry" }).click();

      await expect.element(region.getByText(loaded)).toBeVisible();
    },
  );

  it("shows an error for tasks, and the list after a retry", async () => {
    const failing = new Set(["tasks"]);
    const screen = await renderDashboard(failing);

    await expect.element(screen.getByRole("alert")).toBeVisible();

    failing.clear();
    await screen.getByRole("button", { name: "Retry" }).click();

    await expect.element(screen.getByRole("alert")).not.toBeInTheDocument();
  });
});
