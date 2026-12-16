import type { ApplicationStageChange, PipelineStage } from "../types";
import {
  findNextStage,
  findReopenStageId,
  sortStageChanges,
} from "./applicationHistory";

const stage = (
  id: number,
  kind: PipelineStage["kind"],
  position: number,
): PipelineStage => ({
  id,
  pipeline_id: 1,
  name: `Stage ${id}`,
  kind,
  position,
});

const stages = [
  stage(1, "in_progress", 0),
  stage(2, "in_progress", 1),
  stage(3, "interview", 2),
  stage(4, "recommended", 3),
  stage(5, "declined", 4),
];

const change = (
  id: number,
  from: number | null,
  to: number,
  changedAt: string,
): ApplicationStageChange => ({
  id,
  application_id: 1,
  from_stage_id: from,
  to_stage_id: to,
  to_stage_name: `Stage ${to}`,
  changed_at: changedAt,
});

describe("sortStageChanges", () => {
  it("orders moves by date, then by insertion order for the same instant", () => {
    const sorted = sortStageChanges([
      change(3, 2, 3, "2026-12-03T10:00:00Z"),
      change(2, 1, 2, "2026-12-01T10:00:00Z"),
      change(1, null, 1, "2026-12-01T10:00:00Z"),
    ]);

    expect(sorted.map((item) => item.id)).toEqual([1, 2, 3]);
  });
});

describe("findReopenStageId", () => {
  it("returns the stage the application was in before its rejection", () => {
    const changes = [
      change(1, null, 1, "2026-12-01T10:00:00Z"),
      change(2, 1, 3, "2026-12-02T10:00:00Z"),
      change(3, 3, 5, "2026-12-03T10:00:00Z"),
    ];

    expect(findReopenStageId({ changes, currentStageId: 5, stages })).toBe(3);
  });

  it("uses the latest rejection when the application was rejected twice", () => {
    const changes = [
      change(1, 1, 5, "2026-12-01T10:00:00Z"),
      change(2, 5, 2, "2026-12-02T10:00:00Z"),
      change(3, 2, 5, "2026-12-03T10:00:00Z"),
    ];

    expect(findReopenStageId({ changes, currentStageId: 5, stages })).toBe(2);
  });

  it("falls back to the first active stage without history", () => {
    expect(findReopenStageId({ changes: [], currentStageId: 5, stages })).toBe(
      1,
    );
  });
});

describe("findNextStage", () => {
  it("returns the next non-rejected stage by position", () => {
    expect(findNextStage(stages, 3)?.id).toBe(4);
  });

  it("returns nothing after the last stage before rejection", () => {
    expect(findNextStage(stages, 4)).toBeUndefined();
  });
});
