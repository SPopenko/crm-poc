import { render } from "vitest-browser-react";
import { page, userEvent } from "vitest/browser";

import { DEFAULT_USER } from "../providers/fakerest/authProvider";
import { StoryWrapper, buildUnit, buildCandidate } from "@/test/StoryWrapper";
import { buildStaffMember } from "@/test/StoryWrapper";
import type { Application, Vacancy } from "../types";

const SOURCED = 1;

const vacancy = (overrides: Partial<Vacancy> = {}): Vacancy => ({
  id: 1,
  title: "Drone operator",
  unit_id: 1,
  pipeline_id: 1,
  status: "active",
  workplace: "hybrid",
  employment_type: "permanent",
  openings: 8,
  skills: ["FPV", "Electronics"],
  description: "Operate drones as part of a crew",
  position_code: "101093",
  who_can_apply: "Ukrainian and foreign citizens",
  staff_id: null,
  is_public: true,
  opened_at: "2026-11-01",
  ...overrides,
});

const candidateInFunnel: Application = {
  id: 1,
  vacancy_id: 1,
  candidate_id: 1,
  stage_id: SOURCED,
  stage_entered_at: new Date().toISOString(),
  index: 0,
};

const other = buildStaffMember({
  id: 2,
  first_name: "Taras",
  last_name: "Melnyk",
});

const renderVacancy = (
  vacancy: Vacancy,
  { administrator = true }: { administrator?: boolean } = {},
) =>
  render(
    <StoryWrapper
      data={{
        units: [buildUnit({ id: 1, name: "Brigade 101" })],
        candidates: [buildCandidate({ id: 1 })],
        staff: [buildStaffMember(), other],
        vacancies: [vacancy],
        applications: [candidateInFunnel],
      }}
      authProvider={{
        canAccess: async ({ resource }) =>
          administrator || resource !== "staff",
      }}
      initialEntries={["/vacancies/1/show"]}
    >
      <div />
    </StoryWrapper>,
  );

describe("Vacancy page", () => {
  beforeAll(() => {
    page.viewport(1600, 900);
  });

  it("lets a recruiter take an unassigned vacancy and then release it", async () => {
    const screen = await renderVacancy(vacancy(), { administrator: false });
    await expect
      .element(screen.getByText(/the pipeline is read-only until a recruiter/i))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Add candidates" }))
      .not.toBeInTheDocument();

    await screen.getByRole("button", { name: "Take this vacancy" }).click();

    await expect
      .element(screen.getByRole("button", { name: "Add candidates" }))
      .toBeVisible();
    await expect
      .element(screen.getByText(DEFAULT_USER.first_name, { exact: false }))
      .toBeVisible();
    await screen.getByRole("button", { name: "Release" }).click();
    await expect
      .element(screen.getByRole("button", { name: "Take this vacancy" }))
      .toBeVisible();
  });

  it("keeps a vacancy someone else works read-only for a recruiter", async () => {
    const screen = await renderVacancy(vacancy({ staff_id: 2 }), {
      administrator: false,
    });

    await expect.element(screen.getByText("Taras Melnyk")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Release" }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: "Add candidates" }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: "Status" }))
      .toBeDisabled();
  });

  it("lets only the working recruiter move candidates on the board", async () => {
    const stageOf = (screen: Awaited<ReturnType<typeof renderVacancy>>) =>
      screen.getByRole("region", { name: "Applied", exact: true });
    const dragRight = async (
      screen: Awaited<ReturnType<typeof renderVacancy>>,
    ) => {
      await screen
        .getByRole("listitem", { name: /./ })
        .first()
        .element()
        .focus();
      await userEvent.keyboard(" ");
      await userEvent.keyboard("{ArrowRight}");
      await userEvent.keyboard(" ");
    };

    const readOnly = await renderVacancy(vacancy({ staff_id: 2 }), {
      administrator: false,
    });
    await expect.element(stageOf(readOnly).getByRole("listitem")).toBeVisible();
    await dragRight(readOnly);
    await expect.element(stageOf(readOnly).getByRole("listitem")).toBeVisible();
    await readOnly.unmount();

    const own = await renderVacancy(vacancy({ staff_id: DEFAULT_USER.id }), {
      administrator: false,
    });
    await expect.element(stageOf(own).getByRole("listitem")).toBeVisible();
    await dragRight(own);
    await expect
      .element(stageOf(own).getByRole("listitem"))
      .not.toBeInTheDocument();
  });

  it("lets an administrator release a vacancy another recruiter works", async () => {
    const screen = await renderVacancy(vacancy({ staff_id: 2 }));

    await screen.getByRole("button", { name: "Release" }).click();

    await expect
      .element(screen.getByRole("button", { name: "Take this vacancy" }))
      .toBeVisible();
  });

  it("closes as Filled with a reason and declines the candidates left in the funnel", async () => {
    const screen = await renderVacancy(vacancy({ staff_id: DEFAULT_USER.id }));
    await screen.getByRole("button", { name: "Status" }).click();
    await screen.getByRole("menuitem", { name: "Filled" }).click();

    await expect
      .element(screen.getByRole("radio", { name: "Filled" }))
      .toBeVisible();
    await expect
      .element(screen.getByText("1 candidate is still in the funnel"))
      .toBeVisible();
    await expect
      .element(
        screen.getByRole("checkbox", {
          name: 'Decline them with reason "Vacancy filled"',
        }),
      )
      .toBeChecked();
    await screen.getByRole("button", { name: "Set Filled" }).click();

    await expect
      .element(screen.getByRole("button", { name: "Duplicate as new" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Edit" }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: "Status" }))
      .toBeDisabled();
  });

  it("asks for a cancellation reason from the settings list", async () => {
    const screen = await renderVacancy(vacancy({ staff_id: DEFAULT_USER.id }));
    await screen.getByRole("button", { name: "Status" }).click();
    await screen.getByRole("menuitem", { name: "Cancelled" }).click();

    await expect
      .element(screen.getByRole("radio", { name: "Cancelled by unit" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("radio", { name: "Requirements changed" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("radio", { name: "Filled" }))
      .not.toBeInTheDocument();
  });

  it("duplicates a closed vacancy as a new Active one with the same details", async () => {
    const screen = await renderVacancy(
      vacancy({ status: "filled", closure_reason: "filled", staff_id: 2 }),
    );

    await screen.getByRole("button", { name: "Duplicate as new" }).click();

    await expect
      .element(screen.getByRole("heading", { name: "Drone operator (2)" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Take this vacancy" }))
      .toBeVisible();
  });

  it("shows the skills and the description in the Details tab", async () => {
    const screen = await renderVacancy(vacancy());

    await screen.getByRole("tab", { name: "Details" }).click();

    await expect.element(screen.getByText("Electronics")).toBeVisible();
    await expect
      .element(screen.getByText("Operate drones as part of a crew"))
      .toBeVisible();
  });
});
