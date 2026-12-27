import { describe, expect, it } from "vitest";

import type { PipelineStage } from "../types";
import {
  applicationPath,
  groupByLocalDay,
  stageChips,
  weekRange,
} from "./dashboardMetrics";

// Local dates: the dashboard reasons in the user's time zone
const local = (day: number, hour = 12, minute = 0) =>
  new Date(2026, 11, day, hour, minute);
// Wednesday 9 December 2026, 10:00 local
const NOW = local(9, 10);

const stage = (overrides: Partial<PipelineStage>): PipelineStage => ({
  id: 1,
  pipeline_id: 1,
  name: "Sourced",
  kind: "in_progress",
  position: 0,
  ...overrides,
});

describe("groupByLocalDay", () => {
  it("groups by the user's local day boundaries, dropping past days", () => {
    // Arrange: one minute either side of local midnight
    const items = [
      { id: "yesterday", at: local(8, 23, 59) },
      { id: "today-early", at: local(9, 0, 1) },
      { id: "today-late", at: local(9, 23, 59) },
      { id: "tomorrow", at: local(10, 0, 0) },
      { id: "later", at: local(11, 0, 0) },
    ].map((item) => ({ ...item, at: item.at.toISOString() }));

    // Act
    const groups = groupByLocalDay(items, (item) => item.at, NOW);

    // Assert
    expect(groups.today.map((item) => item.id)).toEqual([
      "today-early",
      "today-late",
    ]);
    expect(groups.tomorrow.map((item) => item.id)).toEqual(["tomorrow"]);
    expect(groups.later.map((item) => item.id)).toEqual(["later"]);
  });
});

describe("weekRange", () => {
  it("runs from Monday to Sunday in the user's time zone", () => {
    const { start, end } = weekRange(NOW);

    expect(start).toEqual(local(7, 0, 0));
    expect(end).toEqual(new Date(2026, 11, 13, 23, 59, 59, 999));
  });
});

describe("stageChips", () => {
  it("lists the vacancy's non-empty stages in pipeline order without rejected", () => {
    const stages = [
      stage({ id: 3, name: "Submitted", position: 2, kind: "in_progress" }),
      stage({ id: 1, name: "Sourced", position: 0 }),
      stage({ id: 2, name: "Screening", position: 1 }),
      stage({ id: 4, name: "Rejected", position: 3, kind: "declined" }),
      stage({ id: 9, pipeline_id: 2, name: "Other", position: 0 }),
    ];

    const chips = stageChips(
      { "1": 4, "2": 0, "3": 3, "4": 2, "9": 1 },
      1,
      stages,
    );

    expect(chips.map(({ stage, count }) => `${count} ${stage.name}`)).toEqual([
      "4 Sourced",
      "3 Submitted",
    ]);
  });
});

describe("applicationPath", () => {
  it("points to the vacancy page with the application panel open", () => {
    expect(applicationPath(4, 12)).toBe("/vacancies/4/show?application=12");
  });
});
