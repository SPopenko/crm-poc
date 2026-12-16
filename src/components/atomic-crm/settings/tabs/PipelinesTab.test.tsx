import { render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";
import { buildCompany, StoryWrapper } from "@/test/StoryWrapper";

import type { Application, Job } from "../../types";
import { JobTypesTab } from "./JobTypesTab";
import { PipelinesTab } from "./PipelinesTab";

// Seeded stage ids (generatePipelines): Agency – tech is 1-8, Tech test = 3
const TECH_TEST_STAGE_ID = 3;

const job = {
  id: 1,
  title: "Backend engineer",
  company_id: 1,
  job_type_id: 1,
  pipeline_id: 1,
  status: "active",
  workplace: "remote",
  employment_type: "permanent",
  openings: 1,
  skills: [],
} as unknown as Job;

const application = (id: number, stageId: number) =>
  ({
    id,
    job_id: 1,
    contact_id: id,
    stage_id: stageId,
    stage_entered_at: "2025-01-01T00:00:00.000Z",
    index: id,
  }) as Application;

const renderTab = (children: React.ReactNode) =>
  render(
    <StoryWrapper
      data={{
        companies: [buildCompany({ id: 1 })],
        jobs: [job],
        applications: [
          application(1, TECH_TEST_STAGE_ID),
          application(2, TECH_TEST_STAGE_ID),
        ],
      }}
    >
      {children}
    </StoryWrapper>,
  );

describe("PipelinesTab", () => {
  it("lists the pipelines with their stage and job counts and the default badge", async () => {
    const screen = await renderTab(<PipelinesTab />);

    const agency = screen.getByRole("button", { name: /Agency – tech/ });
    await expect.element(agency).toMatchTextContent("8 stages · 1 job");
    await expect.element(agency).toMatchTextContent("Default");
    await expect
      .element(screen.getByRole("button", { name: /In-house hiring/ }))
      .toMatchTextContent("6 stages · 0 jobs");
  });

  it("shows the rule broken and disables saving while the pipeline is invalid", async () => {
    const screen = await renderTab(<PipelinesTab />);
    const save = screen.getByRole("button", { name: "Save pipeline" });
    await expect.element(screen.getByLabelText("Kind of Placed")).toBeVisible();

    await screen.getByLabelText("Kind of Placed").selectOptions("active");

    await expect
      .element(screen.getByRole("alert"))
      .toMatchTextContent("A pipeline needs exactly one Placed stage.");
    await expect.element(save).toBeDisabled();

    await screen.getByLabelText("Kind of Sourced").selectOptions("interview");

    await expect
      .element(screen.getByRole("alert"))
      .toMatchTextContent("The first stage must be an Active stage.");
  });

  it("moves the applications of a deleted stage to the chosen stage on save", async () => {
    const screen = await renderTab(<PipelinesTab />);
    await expect
      .element(screen.getByText("2 applications"))
      .toBeInTheDocument();

    await screen.getByRole("button", { name: "Delete Tech test" }).click();
    await expect
      .element(screen.getByRole("dialog"))
      .toMatchTextContent("2 applications are in Tech test. Move them to:");
    await screen
      .getByLabelText("Move applications to")
      .selectOptions("Screening");
    await screen.getByRole("button", { name: "Move 2 applications" }).click();
    await screen.getByRole("button", { name: "Save pipeline" }).click();

    await expect
      .element(screen.getByRole("button", { name: /Agency – tech/ }))
      .toMatchTextContent("7 stages");
    await expect
      .element(screen.getByRole("button", { name: "Delete Tech test" }))
      .not.toBeInTheDocument();
    // the two cards now sit in Screening, the only stage holding cards
    const screeningRow = screen
      .getByRole("listitem")
      .filter({ hasText: "2 applications" });
    await expect
      .element(screeningRow.getByLabelText("Name of stage 2"))
      .toHaveValue("Screening");
  });

  it("creates a pipeline from the default stages, renamed and reordered", async () => {
    const screen = await renderTab(<PipelinesTab />);

    await screen.getByRole("button", { name: "New pipeline" }).click();
    await screen.getByLabelText("Pipeline name").fill("Volume hiring");
    await screen.getByLabelText("Name of stage 2").fill("Assessment");
    await screen.getByRole("button", { name: "Move Assessment down" }).click();
    await screen.getByRole("button", { name: "Save pipeline" }).click();

    const created = screen.getByRole("button", { name: /Volume hiring/ });
    await expect.element(created).toMatchTextContent("5 stages · 0 jobs");
    await expect
      .element(screen.getByLabelText("Name of stage 3"))
      .toHaveValue("Assessment");
    await expect
      .element(screen.getByRole("region", { name: "Board preview" }))
      .toMatchTextContent("AppliedOfferAssessmentPlacedRejected");
  });

  it("offers archive instead of delete for a pipeline in use", async () => {
    const screen = await renderTab(<PipelinesTab />);

    await screen.getByRole("button", { name: /Executive search/ }).click();

    await expect
      .element(screen.getByRole("button", { name: "Archive" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Delete", exact: true }))
      .not.toBeInTheDocument();
  });
});

describe("JobTypesTab", () => {
  it("adds a job type on the default pipeline and switches its pipeline", async () => {
    const screen = await renderTab(<JobTypesTab />);
    await expect
      .element(screen.getByLabelText("Pipeline of Tech – permanent"))
      .toHaveDisplayValue("Agency – tech");

    await screen.getByLabelText("New job type").fill("Volume role");
    await userEvent.keyboard("{Enter}");

    const pipeline = screen.getByLabelText("Pipeline of Volume role");
    await expect.element(pipeline).toHaveDisplayValue("Agency – tech");

    await pipeline.selectOptions("In-house hiring");

    await expect.element(pipeline).toHaveDisplayValue("In-house hiring");
  });
});
