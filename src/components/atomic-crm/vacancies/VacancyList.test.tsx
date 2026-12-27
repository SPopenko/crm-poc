import { render } from "vitest-browser-react";
import { page, userEvent } from "vitest/browser";

import { StoryWrapper, buildUnit, buildStaffMember } from "@/test/StoryWrapper";
import type { Vacancy } from "../types";

const unit = buildUnit({ id: 1, name: "Unit 101" });
const other = buildStaffMember({
  id: 2,
  first_name: "Taras",
  last_name: "Melnyk",
  administrator: false,
});

const vacancy = (id: number, overrides: Partial<Vacancy>): Vacancy => ({
  id,
  title: `Vacancy ${id}`,
  unit_id: 1,
  pipeline_id: 1,
  status: "active",
  openings: 1,
  skills: [],
  opened_at: "2026-11-01",
  position_code: null,
  staff_id: null,
  ...overrides,
});

const data = {
  units: [unit],
  staff: [buildStaffMember(), other],
  vacancies: [
    vacancy(1, {
      title: "Network technician",
      position_code: "100100",
      skills: ["networking"],
      staff_id: 2,
    }),
    vacancy(2, { title: "Web developer", position_code: "106" }),
    vacancy(3, { title: "Accounting clerk", status: "filled", staff_id: 2 }),
  ],
};

const renderList = () =>
  render(
    <StoryWrapper data={data} initialEntries={["/vacancies"]}>
      <div />
    </StoryWrapper>,
  );

describe("Vacancies list", () => {
  beforeAll(() => {
    page.viewport(1600, 900);
  });

  it("lists the active vacancies and flags the ones nobody took as Unassigned", async () => {
    const screen = await renderList();

    await expect.element(screen.getByText("Network technician")).toBeVisible();
    await expect.element(screen.getByText("Web developer")).toBeVisible();
    await expect
      .element(screen.getByText("Accounting clerk"))
      .not.toBeInTheDocument();
    await expect.element(screen.getByText("Unassigned")).toBeVisible();
    await expect.element(screen.getByText("Taras Melnyk")).toBeVisible();
  });

  it("switches between the status tabs", async () => {
    const screen = await renderList();
    await expect.element(screen.getByText("Network technician")).toBeVisible();

    await screen.getByRole("tab", { name: "Filled" }).click();

    await expect.element(screen.getByText("Accounting clerk")).toBeVisible();
    await expect
      .element(screen.getByText("Network technician"))
      .not.toBeInTheDocument();
    await screen.getByRole("tab", { name: "All" }).click();
    await expect.element(screen.getByText("Network technician")).toBeVisible();
    await expect.element(screen.getByText("Accounting clerk")).toBeVisible();
  });

  it("finds a vacancy by its position code", async () => {
    const screen = await renderList();
    await expect.element(screen.getByText("Web developer")).toBeVisible();

    await userEvent.fill(
      screen.getByRole("textbox", {
        name: "Search title, position code, skills",
      }),
      "100100",
    );

    await expect.element(screen.getByText("Network technician")).toBeVisible();
    await expect
      .element(screen.getByText("Web developer"))
      .not.toBeInTheDocument();
  });

  it("creates a vacancy from the form and opens its page", async () => {
    const screen = await renderList();
    await screen.getByRole("button", { name: "New vacancy" }).click();

    await userEvent.fill(page.getByLabelText(/^Title/), "Customer advisor");
    await userEvent.fill(page.getByLabelText(/^Position code/), "200200");
    await page.getByRole("combobox", { name: /unit/i }).click();
    await page.getByRole("option", { name: "Unit 101" }).click();
    await page.getByRole("button", { name: "Save" }).click();

    await expect
      .element(screen.getByRole("heading", { name: "Customer advisor" }))
      .toBeVisible();
  });
});
