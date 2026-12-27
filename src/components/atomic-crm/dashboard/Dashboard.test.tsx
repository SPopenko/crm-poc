import { addDays, setHours, startOfDay, subDays } from "date-fns";
import { render } from "vitest-browser-react";

import {
  buildUnit,
  buildCandidate,
  buildStaffMember,
  StoryWrapper,
} from "@/test/StoryWrapper";
import type { Db } from "../providers/fakerest/dataGenerator/types";
import { Dashboard } from "./Dashboard";

const mockIsMobile = vi.hoisted(() => vi.fn(() => false));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: mockIsMobile }));

// Stage ids of the single recruitment pipeline (generatePipelines)
const SCREENING = 2; // Screening call
const DOCUMENTS = 3; // Documents check
const TESTS = 4;
const INTERVIEW = 5;
const RECOMMENDED = 6;

const ME = 0; // the test identity (DEFAULT_USER)
const OTHER = 1;

const now = new Date();
const today = startOfDay(now);
const iso = (date: Date) => date.toISOString();

const vacancy = (
  id: number,
  title: string,
  staffId: number,
  status = "active",
) => ({
  id,
  title,
  unit_id: 1,
  pipeline_id: 1,
  status,
  workplace: "remote",
  employment_type: "permanent",
  openings: 1,
  skills: [],
  staff_id: staffId,
  opened_at: iso(subDays(now, 10)),
});

const application = (
  id: number,
  vacancyId: number,
  candidateId: number,
  stageId: number,
  extra: Record<string, unknown> = {},
) => ({
  id,
  vacancy_id: vacancyId,
  candidate_id: candidateId,
  stage_id: stageId,
  stage_entered_at: iso(subDays(now, 1)),
  index: 0,
  ...extra,
});

const interview = (id: number, applicationId: number, at: Date) => ({
  id,
  application_id: applicationId,
  scheduled_at: iso(at),
  duration_minutes: 60,
  format: "video",
  status: "scheduled",
});

const candidateNames = [
  "Ann Mine",
  "Ben Stalled",
  "Cid Other",
  "Dee Interviewed",
  "Eve Recommended",
  "Fay Recommended",
  "Gus Old",
];

const buildDb = (): Partial<Db> =>
  ({
    staff: [
      buildStaffMember(),
      buildStaffMember({ id: OTHER, first_name: "Olly", last_name: "Other" }),
    ],
    units: [buildUnit({ id: 1, name: "Acme" })],
    candidates: candidateNames.map((name, index) => {
      const [first_name, last_name] = name.split(" ");
      return buildCandidate({ id: index + 1, first_name, last_name });
    }),
    vacancies: [
      vacancy(1, "Backend engineer", ME),
      vacancy(2, "Product designer", OTHER),
      vacancy(3, "Data analyst", ME, "filled"),
    ],
    applications: [
      application(1, 1, 1, SCREENING),
      application(2, 1, 2, DOCUMENTS, {
        stage_entered_at: iso(subDays(now, 10)),
      }),
      application(3, 2, 3, TESTS),
      application(4, 1, 4, INTERVIEW, { submitted_at: iso(now) }),
      application(5, 3, 5, RECOMMENDED, {
        stage_entered_at: iso(subDays(now, 10)),
      }),
      application(6, 2, 6, RECOMMENDED, {
        stage_entered_at: iso(subDays(now, 20)),
      }),
      // outside the 90-day window
      application(7, 3, 7, RECOMMENDED, {
        stage_entered_at: iso(subDays(now, 120)),
      }),
    ],
    interviews: [
      interview(1, 1, setHours(today, 12)),
      interview(2, 2, setHours(addDays(today, 1), 10)),
      interview(3, 3, setHours(addDays(today, 5), 9)),
    ],
  }) as unknown as Partial<Db>;

const renderDashboard = (data: Partial<Db> = buildDb()) =>
  render(
    <StoryWrapper data={data}>
      <Dashboard />
    </StoryWrapper>,
  );

describe("Dashboard", () => {
  beforeEach(() => {
    mockIsMobile.mockReturnValue(false);
  });

  it("scopes every widget to my work, then to the team's when switching to Everyone", async () => {
    // Arrange
    const screen = await renderDashboard();
    const openVacancies = screen.getByRole("region", {
      name: "Open vacancies",
    });
    const recommendations = screen.getByRole("region", {
      name: "Recent recommendations (last 90 days)",
    });
    const interviews = screen.getByRole("region", {
      name: "Upcoming interviews",
    });
    const health = screen.getByRole("region", { name: "Pipeline health" });

    // Assert: Mine
    await expect
      .element(openVacancies.getByRole("link", { name: /Backend engineer/ }))
      .toBeVisible();
    await expect
      .element(openVacancies.getByRole("link", { name: /Product designer/ }))
      .not.toBeInTheDocument();
    await expect
      .element(recommendations.getByTestId("recommendations-total"))
      .toHaveTextContent("Recommended in 90 days1");
    await expect.element(interviews.getByText("Ann Mine")).toBeVisible();
    await expect
      .element(interviews.getByText("Cid Other"))
      .not.toBeInTheDocument();
    await expect
      .element(health.getByRole("button", { name: /Stuck over 7 days/ }))
      .toHaveTextContent("1Stuck over 7 days");
    await expect
      .element(health.getByText("Letters issued this week"))
      .toBeVisible();
    expect(health.element().textContent).toContain("3Active applications");
    expect(health.element().textContent).toContain("0Letters issued this week");

    // Act
    await screen.getByRole("button", { name: "Everyone" }).click();

    // Assert: Everyone
    await expect
      .element(openVacancies.getByRole("link", { name: /Product designer/ }))
      .toBeVisible();
    await expect
      .element(recommendations.getByTestId("recommendations-total"))
      .toHaveTextContent("Recommended in 90 days2");
    await expect.element(interviews.getByText("Cid Other")).toBeVisible();
    await expect
      .poll(() => health.element().textContent)
      .toContain("4Active applications");
    expect(health.element().textContent).toContain("0Letters issued this week");
  });

  it("shows open vacancies with their stage chips in pipeline order", async () => {
    const screen = await renderDashboard();
    const row = screen
      .getByRole("region", { name: "Open vacancies" })
      .getByRole("link", { name: /Backend engineer/ });

    await expect.element(row).toHaveAttribute("href", "/vacancies/1/show");
    await expect
      .poll(() => row.element().textContent)
      .toMatch(/1 Screening call.*1 Documents check.*1 Interview/);
    await expect.poll(() => row.element().textContent).toContain("3 active");
  });

  it("groups upcoming interviews by day and links to the application panel", async () => {
    const screen = await renderDashboard();
    await screen.getByRole("button", { name: "Everyone" }).click();

    const todayGroup = screen.getByRole("list", { name: "Today" });
    await expect.element(todayGroup.getByText("Ann Mine")).toBeVisible();
    await expect
      .element(
        screen.getByRole("list", { name: "Tomorrow" }).getByText("Ben Stalled"),
      )
      .toBeVisible();
    await expect
      .element(
        screen.getByRole("list", { name: "Later" }).getByText("Cid Other"),
      )
      .toBeVisible();
    await expect
      .element(todayGroup.getByRole("link"))
      .toHaveAttribute("href", "/vacancies/1/show?application=1");
  });

  it("lists the cards stuck for more than 7 days when clicking the KPI", async () => {
    const screen = await renderDashboard();

    await screen.getByRole("button", { name: /Stuck over 7 days/ }).click();

    const stalled = screen.getByRole("list", { name: "Stuck over 7 days" });
    await expect
      .element(stalled.getByRole("link", { name: /Ben Stalled/ }))
      .toBeVisible();
    await expect
      .element(stalled.getByRole("link"))
      .toHaveAttribute("href", "/vacancies/1/show?application=2");
  });

  it("counts every stuck card even when the list shows only the first ones", async () => {
    // Arrange: 60 cards stalled on my vacancy, more than the list holds
    const db = buildDb();
    const ids = Array.from({ length: 60 }, (_, index) => 100 + index);
    const screen = await renderDashboard({
      ...db,
      candidates: [
        ...db.candidates!,
        ...ids.map((id) => buildCandidate({ id })),
      ],
      applications: ids.map((id) =>
        application(id, 1, id, SCREENING, {
          stage_entered_at: iso(subDays(now, 10)),
        }),
      ),
    } as Partial<Db>);

    // Act
    const stuck = screen.getByRole("button", { name: /Stuck over 7 days/ });
    await stuck.click();

    // Assert
    await expect.element(stuck).toHaveTextContent("60Stuck over 7 days");
    await expect.element(screen.getByText("and 10 more")).toBeVisible();
  });

  it("shows the onboarding stepper while no candidate is in a vacancy", async () => {
    const screen = await renderDashboard({
      units: [buildUnit({ id: 1 })],
    } as Partial<Db>);

    await expect
      .element(screen.getByRole("heading", { name: "What's next?" }))
      .toBeVisible();
    await expect.element(screen.getByText("1/3 done")).toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Open a vacancy" }))
      .toHaveAttribute("href", "/vacancies");
    await expect
      .element(screen.getByRole("link", { name: "Go to the vacancy" }))
      .toHaveAttribute("aria-disabled", "true");
  });
});
