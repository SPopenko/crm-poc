import { describe, expect, it } from "vitest";

import type { ApplicationSummary, PipelineStage } from "../../types";
import {
  buildBoardColumns,
  getIndexUpdates,
  groupCardsByStage,
  isOverSla,
  matchesBoardFilter,
  moveCardLocally,
} from "./boardColumns";

const stage = (
  id: number,
  kind: PipelineStage["kind"],
  position: number,
  name = `Stage ${id}`,
): PipelineStage => ({ id, pipeline_id: 1, name, kind, position });

const card = (
  id: number,
  stageId: number,
  index: number,
  overrides: Partial<ApplicationSummary> = {},
): ApplicationSummary =>
  ({
    id,
    vacancy_id: 1,
    candidate_id: id,
    stage_id: stageId,
    stage_entered_at: "2026-12-01T00:00:00.000Z",
    index,
    first_name: `First${id}`,
    last_name: `Last${id}`,
    vacancy_title: "Engineer",
    vacancy_status: "active",
    unit_id: 1,
    stage_name: `Stage ${stageId}`,
    stage_kind: "active",
    stage_position: 0,
    days_in_stage: 0,
    ...overrides,
  }) as ApplicationSummary;

describe("buildBoardColumns", () => {
  it("orders columns by position and puts the rejected stage last", () => {
    // Arrange
    const stages = [
      stage(3, "declined", 1, "Rejected"),
      stage(2, "in_progress", 2, "Submitted"),
      stage(1, "in_progress", 0, "Sourced"),
    ];

    // Act
    const columns = buildBoardColumns(stages, groupCardsByStage(stages, []));

    // Assert
    expect(columns.map((column) => column.stage.name)).toEqual([
      "Sourced",
      "Submitted",
      "Rejected",
    ]);
  });

  it("adds a column for a stage added to the pipeline in Settings", () => {
    const stages = [stage(1, "in_progress", 0), stage(2, "recommended", 1)];
    const edited = [...stages, stage(9, "interview", 2, "Panel")];

    const columns = buildBoardColumns(edited, groupCardsByStage(edited, []));

    expect(columns.map((column) => column.stage.name)).toContain("Panel");
  });
});

describe("groupCardsByStage", () => {
  it("places each card in its stage ordered by index", () => {
    const stages = [stage(1, "in_progress", 0), stage(2, "in_progress", 1)];
    const cards = [card(1, 1, 2), card(2, 1, 0), card(3, 2, 0), card(4, 1, 1)];

    const grouped = groupCardsByStage(stages, cards);

    expect(grouped["1"].map((item) => item.id)).toEqual([2, 4, 1]);
    expect(grouped["2"].map((item) => item.id)).toEqual([3]);
  });

  it("leaves out cards whose stage is not in the pipeline", () => {
    const grouped = groupCardsByStage(
      [stage(1, "in_progress", 0)],
      [card(1, 99, 0)],
    );

    expect(grouped).toEqual({ "1": [] });
  });
});

describe("moveCardLocally", () => {
  const stages = [stage(1, "in_progress", 0), stage(2, "in_progress", 1)];
  const initial = () =>
    groupCardsByStage(stages, [card(1, 1, 0), card(2, 1, 1), card(3, 2, 0)]);

  it("moves a card to another column at the drop position", () => {
    const before = initial();

    const after = moveCardLocally(
      before,
      { stageId: "1", index: 0 },
      { stageId: "2", index: 1 },
    );

    expect(after["1"].map((item) => item.id)).toEqual([2]);
    expect(after["2"].map((item) => item.id)).toEqual([3, 1]);
    expect(String(after["2"][1].stage_id)).toBe("2");
    // the previous state is kept for reverting a cancelled move
    expect(before["1"].map((item) => item.id)).toEqual([1, 2]);
  });

  it("reorders a card within its column", () => {
    const after = moveCardLocally(
      initial(),
      { stageId: "1", index: 0 },
      { stageId: "1", index: 1 },
    );

    expect(after["1"].map((item) => item.id)).toEqual([2, 1]);
  });
});

describe("getIndexUpdates", () => {
  it("writes the index of every card that is out of place", () => {
    const updates = getIndexUpdates([
      { id: 2, index: 1 },
      { id: 1, index: 0 },
      { id: 3, index: 2 },
    ]);

    expect(updates).toEqual([
      { id: 2, index: 0 },
      { id: 1, index: 1 },
    ]);
  });
});

describe("isOverSla", () => {
  it.each([
    [8, 7, true],
    [7, 7, false],
    [30, null, false],
    [5, 0, false],
  ])("days %s with SLA %s is over: %s", (days, sla, expected) => {
    expect(isOverSla(days, sla)).toBe(expected);
  });
});

describe("matchesBoardFilter", () => {
  const ada = card(1, 1, 0, {
    first_name: "Ada",
    last_name: "Lovelace",
    title: "Backend engineer",
  });

  it("matches the full name, the title and skills case-insensitively", () => {
    expect(matchesBoardFilter(ada, "ada love")).toBe(true);
    expect(matchesBoardFilter(ada, "BACKEND")).toBe(true);
    expect(matchesBoardFilter(ada, "rust", ["Go", "Rust"])).toBe(true);
  });

  it("rejects a card that matches nothing", () => {
    expect(matchesBoardFilter(ada, "python", ["Go"])).toBe(false);
  });
});
