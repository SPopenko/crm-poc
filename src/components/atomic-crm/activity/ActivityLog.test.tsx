import { render } from "vitest-browser-react";

import { buildUnit, buildCandidate, StoryWrapper } from "@/test/StoryWrapper";
import { ActivityLog } from "./ActivityLog";

const data = {
  units: [
    buildUnit({ id: 1, name: "Unit Alpha" }),
    buildUnit({ id: 2, name: "Unit Bravo" }),
  ],
  candidates: [buildCandidate({ id: 1, unit_id: 1 })],
  candidate_notes: [],
};

describe("activity log", () => {
  it("lists the latest records, or those of one unit only", async () => {
    const screen = await render(
      <StoryWrapper data={data}>
        <ActivityLog unitId={1} />
      </StoryWrapper>,
    );

    await expect
      .element(screen.getByText("Ada Lovelace", { exact: false }).first())
      .toBeVisible();
    await expect
      .element(screen.getByText("Unit Alpha", { exact: false }).first())
      .toBeVisible();
    await expect
      .element(screen.getByText("Unit Bravo", { exact: false }))
      .not.toBeInTheDocument();
  });
});
