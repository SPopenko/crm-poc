import { render } from "vitest-browser-react";

import { buildUnit, buildCandidate, StoryWrapper } from "@/test/StoryWrapper";
import { ActivityLog } from "./ActivityLog";

const data = {
  units: [
    buildUnit({ id: 1, name: "Unit Alpha" }),
    buildUnit({ id: 2, name: "Unit Bravo" }),
  ],
  candidates: [buildCandidate({ id: 1 })],
  candidate_notes: [
    {
      id: 1,
      candidate_id: 1,
      date: "2025-02-01T10:00:00.000Z",
      staff_id: 0,
      status: "open-to-offers",
      text: "Called about documents",
    },
  ],
};

describe("activity log", () => {
  it("lists a unit's own creation only, with no candidate or note", async () => {
    const screen = await render(
      <StoryWrapper data={data}>
        <ActivityLog unitId={1} />
      </StoryWrapper>,
    );

    await expect
      .element(screen.getByText("Unit Alpha", { exact: false }).first())
      .toBeVisible();
    await expect
      .element(screen.getByText("Unit Bravo", { exact: false }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByText("Ada Lovelace", { exact: false }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByText("Called about documents"))
      .not.toBeInTheDocument();
  });

  it("lists a candidate creation without a unit in the general log", async () => {
    const screen = await render(
      <StoryWrapper data={{ ...data, candidate_notes: [] }}>
        <ActivityLog />
      </StoryWrapper>,
    );

    await expect
      .element(screen.getByText("Ada Lovelace", { exact: false }).first())
      .toBeVisible();
  });
});
