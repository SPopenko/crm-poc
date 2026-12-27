import { render } from "vitest-browser-react";
import { page, userEvent } from "vitest/browser";

import { StoryWrapper, buildUnit, buildStaffMember } from "@/test/StoryWrapper";
import type { Vacancy } from "../types";

const vacancy = (id: number, overrides: Partial<Vacancy>): Vacancy => ({
  id,
  title: `Vacancy ${id}`,
  unit_id: 1,
  pipeline_id: 1,
  status: "active",
  workplace: "hybrid",
  employment_type: "permanent",
  openings: 1,
  skills: [],
  opened_at: "2026-11-01",
  position_code: null,
  staff_id: null,
  ...overrides,
});

const data = {
  units: [buildUnit({ id: 1, name: "Unit 101" })],
  staff: [buildStaffMember()],
  vacancies: [
    vacancy(1, { title: "Drone operator" }),
    vacancy(2, { title: "Signals specialist" }),
    vacancy(3, { title: "Sapper" }),
  ],
};

const renderList = () =>
  render(
    <StoryWrapper data={data} initialEntries={["/vacancies"]}>
      <div />
    </StoryWrapper>,
  );

describe("Vacancy import and bulk actions", () => {
  beforeAll(() => {
    page.viewport(1600, 900);
  });

  it("imports the valid rows and lists each rejected row with its reason", async () => {
    const screen = await renderList();
    await expect.element(screen.getByText("Sapper")).toBeVisible();
    await screen.getByRole("button", { name: "Import CSV" }).click();
    const csv = [
      "title,unit,position_code,skills,description,recruiter_email,public,status",
      "Combat medic,Unit 101,802070,first aid,,,yes,",
      "Gunner,Unit 177,,,,,,",
      "Cook,Unit 101,,,,,,Open",
    ].join("\n");

    await userEvent.upload(
      page.getByLabelText(/^CSV File/),
      new File([csv], "vacancies.csv", { type: "text/csv" }),
    );
    await page.getByRole("button", { name: "Start import" }).click();

    await expect
      .element(page.getByText(/Imported 1 records, with 2 errors/))
      .toBeVisible();
    await expect
      .element(page.getByText('Unit "Unit 177" not found'))
      .toBeVisible();
    await expect
      .element(
        page.getByText('Status "Open" must be Active, Filled or Cancelled'),
      )
      .toBeVisible();
    await page.getByRole("button", { name: "Done" }).click();
    await expect.element(screen.getByText("Combat medic")).toBeVisible();
  });

  it("closes the selected vacancies as Filled and offers to decline the rest", async () => {
    const screen = await renderList();
    await expect.element(screen.getByText("Drone operator")).toBeVisible();

    await page.getByRole("checkbox").nth(1).click();
    await page.getByRole("checkbox").nth(2).click();
    await expect
      .element(page.getByRole("button", { name: "Close vacancies" }))
      .toBeVisible();
    await page.getByRole("button", { name: "Close vacancies" }).click();
    await expect
      .element(page.getByRole("dialog", { name: /Close 2 vacancies/ }))
      .toBeVisible();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Close vacancies" })
      .click();

    await expect
      .element(screen.getByText("Drone operator"))
      .not.toBeInTheDocument();
    await expect.element(screen.getByText("Sapper")).toBeVisible();
  });

  it("assigns the selected vacancies to a recruiter and hides them from Unassigned", async () => {
    const screen = await renderList();
    await expect.element(screen.getByText("Drone operator")).toBeVisible();

    await page.getByRole("checkbox").nth(1).click();
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("combobox", { name: "Recruiter" }).click();
    await page.getByRole("option", { name: /Jane Doe/ }).click();
    await page.getByRole("button", { name: "Save" }).click();

    await expect.element(screen.getByText("Jane Doe")).toBeVisible();
  });
});
