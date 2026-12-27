import { render } from "vitest-browser-react";
import { page, userEvent } from "vitest/browser";

import { StoryWrapper, buildUnit, buildStaffMember } from "@/test/StoryWrapper";
import type { Vacancy } from "../types";

const unit = buildUnit({ id: 1, name: "Brigade 101" });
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
  units: [unit],
  staff: [buildStaffMember(), other],
  vacancies: [
    vacancy(1, {
      title: "Drone operator",
      position_code: "101093",
      skills: ["fpv"],
      staff_id: 2,
    }),
    vacancy(2, { title: "Signals specialist", position_code: "106" }),
    vacancy(3, { title: "Artillery gunner", status: "filled", staff_id: 2 }),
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

    await expect.element(screen.getByText("Drone operator")).toBeVisible();
    await expect.element(screen.getByText("Signals specialist")).toBeVisible();
    await expect
      .element(screen.getByText("Artillery gunner"))
      .not.toBeInTheDocument();
    await expect.element(screen.getByText("Unassigned")).toBeVisible();
    await expect.element(screen.getByText("Taras Melnyk")).toBeVisible();
  });

  it("switches between the status tabs", async () => {
    const screen = await renderList();
    await expect.element(screen.getByText("Drone operator")).toBeVisible();

    await screen.getByRole("tab", { name: "Filled" }).click();

    await expect.element(screen.getByText("Artillery gunner")).toBeVisible();
    await expect
      .element(screen.getByText("Drone operator"))
      .not.toBeInTheDocument();
    await screen.getByRole("tab", { name: "All" }).click();
    await expect.element(screen.getByText("Drone operator")).toBeVisible();
    await expect.element(screen.getByText("Artillery gunner")).toBeVisible();
  });

  it("finds a vacancy by its position code", async () => {
    const screen = await renderList();
    await expect.element(screen.getByText("Signals specialist")).toBeVisible();

    await userEvent.fill(
      screen.getByRole("textbox", {
        name: "Search title, position code, skills",
      }),
      "101093",
    );

    await expect.element(screen.getByText("Drone operator")).toBeVisible();
    await expect
      .element(screen.getByText("Signals specialist"))
      .not.toBeInTheDocument();
  });

  it("creates a vacancy from the form and opens its page", async () => {
    const screen = await renderList();
    await screen.getByRole("button", { name: "New vacancy" }).click();

    await userEvent.fill(page.getByLabelText(/^Title/), "Combat medic");
    await userEvent.fill(page.getByLabelText(/^Position code/), "802070");
    await page.getByRole("combobox", { name: /unit/i }).click();
    await page.getByRole("option", { name: "Brigade 101" }).click();
    await page.getByRole("button", { name: "Save" }).click();

    await expect
      .element(screen.getByRole("heading", { name: "Combat medic" }))
      .toBeVisible();
  });
});
