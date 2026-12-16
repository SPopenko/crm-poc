import { render } from "vitest-browser-react";
import { buildCompany, StoryWrapper } from "@/test/StoryWrapper";

import type { Application, Job } from "../types";
import { StageMappingDialog } from "./StageMappingDialog";

// Seeded stage ids (generatePipelines): Agency – tech 1-8 (Sourced 1,
// Submitted to client 4, Client interview 5), In-house hiring 18-23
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

describe("StageMappingDialog", () => {
  it("prefills each stage holding cards by kind, then position, and moves every application", async () => {
    const screen = await render(
      <StoryWrapper
        data={{
          companies: [buildCompany({ id: 1 })],
          jobs: [job],
          applications: [
            application(1, 1),
            application(2, 4),
            application(3, 5),
            application(4, 5),
          ],
        }}
      >
        <StageMappingDialog
          jobId={1}
          fromPipelineId={1}
          toPipelineId={3}
          onCancel={() => undefined}
        />
      </StoryWrapper>,
    );

    await expect
      .element(screen.getByLabelText("New stage for Sourced"))
      .toHaveDisplayValue("Applied");
    await expect
      .element(screen.getByLabelText("New stage for Client interview"))
      .toHaveDisplayValue("Onsite");
    // no submitted stage in In-house hiring: the open stage at the same position
    await expect
      .element(screen.getByLabelText("New stage for Submitted to client"))
      .toHaveDisplayValue("Offer");
    await expect
      .element(screen.getByText("Client interview (2)"))
      .toBeVisible();
    // stages without cards are not listed
    await expect
      .element(screen.getByLabelText("New stage for Screening"))
      .not.toBeInTheDocument();

    await screen
      .getByLabelText("New stage for Submitted to client")
      .selectOptions("Phone screen");
    await screen.getByRole("button", { name: "Switch pipeline" }).click();

    await expect
      .element(screen.getByText("4 applications moved"))
      .toBeVisible();
  });
});
