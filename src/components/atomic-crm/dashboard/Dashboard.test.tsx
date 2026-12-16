import { addDays, setHours, startOfDay, subDays } from "date-fns";
import { render } from "vitest-browser-react";

import {
  buildCompany,
  buildContact,
  buildSale,
  StoryWrapper,
} from "@/test/StoryWrapper";
import type { Db } from "../providers/fakerest/dataGenerator/types";
import { Dashboard } from "./Dashboard";

const mockIsMobile = vi.hoisted(() => vi.fn(() => false));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: mockIsMobile }));

// Seeded "Agency – tech" pipeline stage ids (generatePipelines)
const SCREENING = 2;
const TECH_TEST = 3; // SLA 7 days
const SUBMITTED = 4;
const OFFER = 6;
const PLACED = 7;

const ME = 0; // the test identity (DEFAULT_USER)
const OTHER = 1;

const now = new Date();
const today = startOfDay(now);
const iso = (date: Date) => date.toISOString();

const job = (
  id: number,
  title: string,
  salesId: number,
  status = "active",
) => ({
  id,
  title,
  company_id: 1,
  job_type_id: 1,
  pipeline_id: 1,
  status,
  workplace: "remote",
  employment_type: "permanent",
  openings: 1,
  skills: [],
  sales_id: salesId,
  opened_at: iso(subDays(now, 10)),
});

const application = (
  id: number,
  jobId: number,
  contactId: number,
  stageId: number,
  extra: Record<string, unknown> = {},
) => ({
  id,
  job_id: jobId,
  contact_id: contactId,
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

const placement = (
  id: number,
  applicationId: number,
  jobId: number,
  contactId: number,
  salesId: number,
  placedAt: Date,
  feeAmount: number,
) => ({
  id,
  application_id: applicationId,
  job_id: jobId,
  contact_id: contactId,
  company_id: 1,
  salary: feeAmount * 5,
  start_date: iso(placedAt),
  fee_percent: 20,
  fee_amount: feeAmount,
  placed_at: iso(placedAt),
  invoice_status: "not_invoiced",
  sales_id: salesId,
});

const contactNames = [
  "Ann Mine",
  "Ben Stalled",
  "Cid Other",
  "Dee Submitted",
  "Eve Placed",
  "Fay Placed",
  "Gus Old",
];

const buildDb = (): Partial<Db> =>
  ({
    sales: [
      buildSale(),
      buildSale({ id: OTHER, first_name: "Olly", last_name: "Other" }),
    ],
    companies: [buildCompany({ id: 1, name: "Acme" })],
    contacts: contactNames.map((name, index) => {
      const [first_name, last_name] = name.split(" ");
      return buildContact({ id: index + 1, first_name, last_name });
    }),
    jobs: [
      job(1, "Backend engineer", ME),
      job(2, "Product designer", OTHER),
      job(3, "Data analyst", ME, "filled"),
    ],
    applications: [
      application(1, 1, 1, SCREENING),
      application(2, 1, 2, TECH_TEST, {
        stage_entered_at: iso(subDays(now, 10)),
      }),
      application(3, 2, 3, OFFER),
      application(4, 1, 4, SUBMITTED, { submitted_at: iso(now) }),
      application(5, 3, 5, PLACED),
      application(6, 2, 6, PLACED),
      application(7, 3, 7, PLACED),
    ],
    interviews: [
      interview(1, 1, setHours(today, 12)),
      interview(2, 2, setHours(addDays(today, 1), 10)),
      interview(3, 3, setHours(addDays(today, 5), 9)),
    ],
    placements: [
      placement(1, 5, 3, 5, ME, subDays(now, 10), 10000),
      placement(2, 6, 2, 6, OTHER, subDays(now, 20), 5000),
      // outside the 90-day window
      placement(3, 7, 3, 7, ME, subDays(now, 120), 99999),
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
    const openJobs = screen.getByRole("region", { name: "Open jobs" });
    const placements = screen.getByRole("region", {
      name: "Recent placements (last 90 days)",
    });
    const interviews = screen.getByRole("region", {
      name: "Upcoming interviews",
    });
    const health = screen.getByRole("region", { name: "Pipeline health" });

    // Assert: Mine
    await expect
      .element(openJobs.getByRole("link", { name: /Backend engineer/ }))
      .toBeVisible();
    await expect
      .element(openJobs.getByRole("link", { name: /Product designer/ }))
      .not.toBeInTheDocument();
    await expect
      .element(placements.getByTestId("placements-total"))
      .toHaveTextContent("Total fees, 1 placement$10,000");
    await expect.element(interviews.getByText("Ann Mine")).toBeVisible();
    await expect
      .element(interviews.getByText("Cid Other"))
      .not.toBeInTheDocument();
    await expect
      .element(health.getByRole("button", { name: /Over SLA/ }))
      .toHaveTextContent("1Over SLA");
    await expect.element(health.getByText("Offers out")).toBeVisible();
    expect(health.element().textContent).toContain("3Active applications");
    expect(health.element().textContent).toContain("0Offers out");

    // Act
    await screen.getByRole("button", { name: "Everyone" }).click();

    // Assert: Everyone
    await expect
      .element(openJobs.getByRole("link", { name: /Product designer/ }))
      .toBeVisible();
    await expect
      .element(placements.getByTestId("placements-total"))
      .toHaveTextContent("Total fees, 2 placements$15,000");
    await expect.element(interviews.getByText("Cid Other")).toBeVisible();
    await expect
      .poll(() => health.element().textContent)
      .toContain("4Active applications");
    expect(health.element().textContent).toContain("1Offers out");
  });

  it("shows open jobs with their stage chips in pipeline order", async () => {
    const screen = await renderDashboard();
    const row = screen
      .getByRole("region", { name: "Open jobs" })
      .getByRole("link", { name: /Backend engineer/ });

    await expect.element(row).toHaveAttribute("href", "/jobs/1/show");
    await expect
      .poll(() => row.element().textContent)
      .toMatch(/1 Screening.*1 Tech test.*1 Submitted to client/);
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
      .toHaveAttribute("href", "/jobs/1/show?application=1");
  });

  it("lists the cards over their stage SLA when clicking the KPI", async () => {
    const screen = await renderDashboard();

    await screen.getByRole("button", { name: /Over SLA/ }).click();

    const stalled = screen.getByRole("list", { name: "Over SLA" });
    await expect
      .element(stalled.getByRole("link", { name: /Ben Stalled/ }))
      .toBeVisible();
    await expect
      .element(stalled.getByRole("link"))
      .toHaveAttribute("href", "/jobs/1/show?application=2");
  });

  it("shows the onboarding stepper while no candidate is in a job", async () => {
    const screen = await renderDashboard({
      companies: [buildCompany({ id: 1 })],
    } as Partial<Db>);

    await expect
      .element(screen.getByRole("heading", { name: "What's next?" }))
      .toBeVisible();
    await expect.element(screen.getByText("1/3 done")).toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Open a job" }))
      .toHaveAttribute("href", "/jobs");
    await expect
      .element(screen.getByRole("link", { name: "Go to the job" }))
      .toHaveAttribute("aria-disabled", "true");
  });
});
