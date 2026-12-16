import { ResourceContextProvider } from "ra-core";
import { render } from "vitest-browser-react";
import { buildCompany, buildContact, StoryWrapper } from "@/test/StoryWrapper";

import type { Db } from "../providers/fakerest/dataGenerator/types";
import { CompanyList } from "./CompanyList";
import { CompanyShow } from "./CompanyShow";

const mockIsMobile = vi.hoisted(() => vi.fn(() => false));
vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: mockIsMobile,
}));

const job = (overrides: Record<string, unknown>) => ({
  title: "Backend engineer",
  hiring_manager_id: null,
  job_type_id: 1,
  pipeline_id: 1,
  status: "active",
  workplace: "remote",
  employment_type: "permanent",
  fee_percent: null,
  openings: 1,
  skills: [],
  sales_id: 0,
  opened_at: "2026-11-01T00:00:00.000Z",
  ...overrides,
});

const buildData = (): Partial<Db> =>
  ({
    companies: [
      buildCompany({
        id: 1,
        name: "Acme",
        fee_percent: 18,
        fee_type: "contingency",
        exclusive: true,
        guarantee_days: null,
      }),
      buildCompany({
        id: 2,
        name: "Globex",
        fee_percent: 25,
        fee_type: "retained",
        exclusive: false,
      }),
    ],
    contacts: [
      buildContact({
        id: 1,
        company_id: 1,
        first_name: "Hana",
        last_name: "Manager",
        title: "VP Engineering",
        contact_type: "client_contact",
      }),
      buildContact({
        id: 2,
        company_id: 1,
        first_name: "Carl",
        last_name: "Candidate",
        contact_type: "candidate",
      }),
      buildContact({
        id: 3,
        company_id: 2,
        first_name: "Otto",
        last_name: "Other",
        contact_type: "client_contact",
      }),
    ],
    jobs: [job({ id: 1, company_id: 1, hiring_manager_id: 1 })],
    placements: [
      {
        id: 1,
        application_id: 1,
        job_id: 1,
        contact_id: 2,
        company_id: 1,
        salary: 100000,
        start_date: "2026-11-02",
        fee_percent: 18,
        fee_amount: 18000,
        guarantee_end_date: "2027-01-31",
        placed_at: "2026-10-15",
        invoice_status: "invoiced",
        sales_id: 0,
      },
    ],
  }) as unknown as Partial<Db>;

describe("Clients list", () => {
  it("shows each client's terms on one line", async () => {
    const screen = await render(
      <StoryWrapper data={buildData()}>
        <ResourceContextProvider value="companies">
          <CompanyList />
        </ResourceContextProvider>
      </StoryWrapper>,
    );

    await expect
      .element(screen.getByText("18% · Contingency · Exclusive"))
      .toBeVisible();
    await expect.element(screen.getByText("25% · Retained")).toBeVisible();
  });

  it("keeps only clients with open jobs when 'Has open jobs' is on", async () => {
    const screen = await render(
      <StoryWrapper data={buildData()}>
        <ResourceContextProvider value="companies">
          <CompanyList />
        </ResourceContextProvider>
      </StoryWrapper>,
    );
    await expect
      .element(screen.getByRole("cell", { name: /Globex/ }))
      .toBeVisible();

    await screen.getByRole("button", { name: "Has open jobs" }).click();

    await expect
      .element(screen.getByRole("cell", { name: /Globex/ }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("cell", { name: /Acme/ }))
      .toBeVisible();
  });
});

describe("Client page", () => {
  beforeEach(() => {
    mockIsMobile.mockReturnValue(false);
  });

  it("shows the terms card with the settings guarantee as fallback", async () => {
    const screen = await render(
      <StoryWrapper data={buildData()}>
        <CompanyShow resource="companies" id={1} />
      </StoryWrapper>,
    );

    await expect
      .element(
        screen.getByText("18% · Contingency · Exclusive · 90-day guarantee"),
      )
      .toBeVisible();
  });

  it("lists only this client's hiring managers, with the jobs they own", async () => {
    const screen = await render(
      <StoryWrapper
        data={buildData()}
        initialEntries={["/companies/1/show/hiring-managers"]}
      >
        <CompanyShow resource="companies" id={1} />
      </StoryWrapper>,
    );

    await screen.getByRole("tab", { name: "Hiring managers" }).click();

    await expect.element(screen.getByText("Hana Manager")).toBeVisible();
    await expect.element(screen.getByText("VP Engineering")).toBeVisible();
    await expect
      .element(screen.getByRole("cell", { name: "Backend engineer" }))
      .toBeVisible();
    await expect
      .element(screen.getByText("Carl Candidate"))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByText("Otto Other"))
      .not.toBeInTheDocument();
  });

  it("adds a hiring manager from the short form", async () => {
    const screen = await render(
      <StoryWrapper data={buildData()}>
        <CompanyShow resource="companies" id={1} />
      </StoryWrapper>,
    );
    await screen.getByRole("tab", { name: "Hiring managers" }).click();

    await screen.getByRole("button", { name: "Add hiring manager" }).click();
    await screen.getByRole("textbox", { name: /First name/ }).fill("Nia");
    await screen.getByRole("textbox", { name: /Last name/ }).fill("New");
    await screen.getByRole("textbox", { name: "Email" }).fill("nia@acme.test");
    await screen
      .getByRole("dialog")
      .getByRole("button", { name: "Add hiring manager" })
      .click();

    await expect.element(screen.getByText("Nia New")).toBeVisible();
    await expect.element(screen.getByText("nia@acme.test")).toBeVisible();
  });

  it("shows fee and guarantee end of the client's placements", async () => {
    const screen = await render(
      <StoryWrapper data={buildData()}>
        <CompanyShow resource="companies" id={1} />
      </StoryWrapper>,
    );

    await screen.getByRole("tab", { name: "Placements" }).click();

    await expect.element(screen.getByText("Carl Candidate")).toBeVisible();
    await expect.element(screen.getByText("$18,000")).toBeVisible();
    await expect
      .element(screen.getByText(new Date("2027-01-31").toLocaleDateString()))
      .toBeVisible();
  });
});
