import { ResourceContextProvider } from "ra-core";
import { render } from "vitest-browser-react";
import { buildCompany, StoryWrapper } from "@/test/StoryWrapper";

import type { Db } from "../providers/fakerest/dataGenerator/types";
import { CompanyList } from "./CompanyList";

const vacancy = (overrides: Record<string, unknown>) => ({
  title: "Vacancy",
  status: "active",
  openings: 1,
  skills: [],
  opened_at: "2026-11-01T00:00:00.000Z",
  ...overrides,
});

const buildData = (): Partial<Db> =>
  ({
    companies: [
      buildCompany({
        id: 1,
        name: "Unit Alpha",
        unit_type: "field-unit",
        region: "Northern",
      }),
      buildCompany({
        id: 2,
        name: "Unit Beta",
        unit_type: "regional-office",
        region: "Southern",
      }),
      buildCompany({ id: 3, name: "Unit Gamma", unit_type: "field-unit" }),
    ],
    jobs: [
      vacancy({ id: 1, company_id: 1, sales_id: 0 }),
      vacancy({ id: 2, company_id: 1, sales_id: null }),
      vacancy({ id: 3, company_id: 3, sales_id: null }),
    ],
  }) as unknown as Partial<Db>;

const renderList = () =>
  render(
    <StoryWrapper data={buildData()}>
      <ResourceContextProvider value="companies">
        <CompanyList />
      </ResourceContextProvider>
    </StoryWrapper>,
  );

describe("Units list", () => {
  it("shows each unit as a card with type, region, open vacancies and recruiters", async () => {
    const screen = await renderList();

    const alpha = screen.getByRole("link", { name: /Unit Alpha/ });
    await expect.element(alpha).toBeVisible();
    const alphaText = () => alpha.element().textContent;
    await expect.poll(alphaText).toContain("Field unit · Northern");
    await expect.poll(alphaText).toContain("2 open vacancies");
    await expect.poll(alphaText).toContain("1 recruiter");
    const beta = screen.getByRole("link", { name: /Unit Beta/ });
    await expect
      .poll(() => beta.element().textContent)
      .toContain("No open vacancies");
  });

  it("labels a unit whose open vacancy has no recruiter as unassigned", async () => {
    const screen = await renderList();

    const gamma = screen.getByRole("link", { name: /Unit Gamma/ });
    await expect
      .poll(() => gamma.element().textContent)
      .toContain("Unassigned");
  });

  it("keeps only units with open vacancies when 'Has open vacancies' is on", async () => {
    const screen = await renderList();
    await expect
      .element(screen.getByRole("link", { name: /Unit Beta/ }))
      .toBeVisible();

    await screen.getByRole("button", { name: "Has open vacancies" }).click();

    await expect
      .element(screen.getByRole("link", { name: /Unit Beta/ }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("link", { name: /Unit Alpha/ }))
      .toBeVisible();
  });

  it("filters by unit type from Settings", async () => {
    const screen = await renderList();

    await screen.getByRole("button", { name: "Regional office" }).click();

    await expect
      .element(screen.getByRole("link", { name: /Unit Beta/ }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: /Unit Alpha/ }))
      .not.toBeInTheDocument();
  });

  it("keeps only units with an unassigned open vacancy when 'Unassigned' is on", async () => {
    const screen = await renderList();

    await screen.getByRole("button", { name: "Unassigned" }).click();

    await expect
      .element(screen.getByRole("link", { name: /Unit Gamma/ }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: /Unit Beta/ }))
      .not.toBeInTheDocument();
  });
});
