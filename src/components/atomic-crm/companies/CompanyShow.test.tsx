import { render } from "vitest-browser-react";
import { buildCompany, StoryWrapper } from "@/test/StoryWrapper";

import { generatePipelines } from "../providers/fakerest/dataGenerator/pipelines";
import type { Db } from "../providers/fakerest/dataGenerator/types";
import { CompanyShow } from "./CompanyShow";

const mockIsMobile = vi.hoisted(() => vi.fn(() => false));
vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: mockIsMobile,
}));

// Stage ids of the single pipeline (generatePipelines)
const APPLIED = 1;
const INTERVIEW = 5;
const RECOMMENDED = 6;

const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) =>
  new Date(Date.now() - days * DAY_MS).toISOString();

const vacancy = (overrides: Record<string, unknown>) => ({
  title: "Vacancy",
  job_type_id: 1,
  pipeline_id: 1,
  status: "active",
  openings: 2,
  skills: [],
  opened_at: daysAgo(30),
  ...overrides,
});

const application = (overrides: Record<string, unknown>) => ({
  stage_id: APPLIED,
  index: 0,
  stage_entered_at: daysAgo(1),
  submitted_at: null,
  created_at: daysAgo(20),
  ...overrides,
});

const buildData = (): Partial<Db> =>
  ({
    ...generatePipelines({} as Db),
    companies: [
      buildCompany({
        id: 1,
        name: "Unit Alpha",
        unit_type: "field-unit",
        region: "Northern",
        notes: "Interviews on Tuesdays",
      }),
      buildCompany({ id: 2, name: "Unit Beta" }),
    ],
    contacts: [
      {
        id: 1,
        first_name: "Ann",
        last_name: "Candidate",
        contact_type: "candidate",
      },
      {
        id: 2,
        first_name: "Bob",
        last_name: "Candidate",
        contact_type: "candidate",
      },
    ],
    unit_contact_points: [
      {
        id: 1,
        company_id: 1,
        name: "Head Alpha",
        role: "Head of unit",
        phone: "+1 555 0101",
        email: "head@alpha.test",
      },
      { id: 2, company_id: 2, name: "Head Beta", role: "Head of unit" },
    ],
    jobs: [
      vacancy({
        id: 1,
        company_id: 1,
        title: "Drone operator",
        position_code: "P-101",
        decision_maker_id: 1,
        sales_id: 0,
      }),
      vacancy({ id: 2, company_id: 2, title: "Beta vacancy" }),
    ],
    applications: [
      application({
        id: 1,
        job_id: 1,
        contact_id: 1,
        stage_id: RECOMMENDED,
        submitted_at: daysAgo(5),
        created_at: daysAgo(10),
      }),
      application({
        id: 2,
        job_id: 1,
        contact_id: 2,
        stage_id: INTERVIEW,
        submitted_at: daysAgo(3),
        created_at: daysAgo(10),
      }),
    ],
  }) as unknown as Partial<Db>;

const renderUnit = (path = "/companies/1/show") =>
  render(
    <StoryWrapper data={buildData()} initialEntries={[path]}>
      <CompanyShow resource="companies" id={1} />
    </StoryWrapper>,
  );

describe("Unit page", () => {
  beforeEach(() => {
    mockIsMobile.mockReturnValue(false);
  });

  it("shows the unit with its type, region, Edit and New vacancy", async () => {
    const screen = await renderUnit();

    await expect
      .element(screen.getByRole("heading", { name: "Unit Alpha" }))
      .toBeVisible();
    await expect
      .element(screen.getByText("Field unit · Northern region"))
      .toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Edit" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "New vacancy" }))
      .toBeVisible();
    await expect
      .element(screen.getByText("Interviews on Tuesdays"))
      .toBeVisible();
  });

  it("lists this unit's vacancies with position code, filled, funnel and decision-maker", async () => {
    const screen = await renderUnit();

    await expect
      .element(screen.getByRole("cell", { name: "Drone operator" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("cell", { name: "P-101" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("cell", { name: "1 of 2" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("cell", { name: "Head Alpha" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("cell", { name: "Beta vacancy" }))
      .not.toBeInTheDocument();
  });

  it("shows this quarter's numbers in the side panel", async () => {
    const screen = await renderUnit();

    await expect
      .element(screen.getByText("submitted for interview"))
      .toBeVisible();
    await expect.element(screen.getByText("50%")).toBeVisible();
  });

  it("lists only this unit's contact points with who decides on which vacancy", async () => {
    const screen = await renderUnit();

    await screen.getByRole("tab", { name: /Contact points/ }).click();

    await expect.element(screen.getByText("Head Alpha")).toBeVisible();
    await expect.element(screen.getByText("head@alpha.test")).toBeVisible();
    await expect
      .element(screen.getByText("Decides: Drone operator"))
      .toBeVisible();
    await expect.element(screen.getByText("Head Beta")).not.toBeInTheDocument();
  });

  it("adds a contact point from the short form", async () => {
    const screen = await renderUnit("/companies/1/show/contact-points");

    await screen.getByRole("button", { name: "Add contact point" }).click();
    await screen
      .getByRole("textbox", { name: /Name and rank/ })
      .fill("Maj. New Person");
    await screen
      .getByRole("textbox", { name: "Role" })
      .fill("Personnel officer");
    await screen.getByRole("button", { name: "Save contact point" }).click();

    await expect.element(screen.getByText("Maj. New Person")).toBeVisible();
    await expect.element(screen.getByText("Personnel officer")).toBeVisible();
  });

  it("shows no commercial terms", async () => {
    const screen = await renderUnit();

    await expect.element(screen.getByText("Unit Alpha").first()).toBeVisible();
    await expect
      .element(screen.getByText(/guarantee|Contingency|Retained/i))
      .not.toBeInTheDocument();
  });
});
