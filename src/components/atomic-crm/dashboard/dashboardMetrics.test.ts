import { describe, expect, it } from "vitest";

import type { ApplicationSummary, PipelineStage } from "../types";
import {
  applicationPath,
  computePipelineHealth,
  groupByLocalDay,
  recommendationsInWindow,
  stageChips,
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

const application = (
  overrides: Partial<ApplicationSummary>,
): ApplicationSummary =>
  ({
    id: 1,
    job_id: 1,
    contact_id: 1,
    stage_id: 1,
    stage_entered_at: NOW.toISOString(),
    index: 0,
    job_title: "Backend engineer",
    job_status: "active",
    company_id: 1,
    stage_name: "Sourced",
    stage_kind: "active",
    stage_position: 0,
    days_in_stage: 0,
    ...overrides,
  }) as ApplicationSummary;

describe("recommendationsInWindow", () => {
  it("keeps recommended applications of the last 90 days, newest first", () => {
    // Arrange
    const applications = [
      application({
        id: 1,
        stage_kind: "recommended",
        stage_entered_at: local(8).toISOString(),
      }),
      // 90 days before 9 Dec is 10 Sep: from local midnight it counts
      application({
        id: 2,
        stage_kind: "recommended",
        stage_entered_at: new Date(2026, 8, 10, 0, 30).toISOString(),
      }),
      application({
        id: 3,
        stage_kind: "recommended",
        stage_entered_at: new Date(2026, 8, 9, 23, 0).toISOString(),
      }),
      application({
        id: 4,
        stage_kind: "in_progress",
        stage_entered_at: local(8).toISOString(),
      }),
      application({
        id: 5,
        stage_kind: "recommended",
        stage_entered_at: local(5).toISOString(),
      }),
    ];

    // Act
    const inWindow = recommendationsInWindow(applications, NOW);

    // Assert
    expect(inWindow.map((row) => row.id)).toEqual([1, 5, 2]);
  });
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

describe("computePipelineHealth", () => {
  it("counts active applications, this week's submissions, interviews and letters, and cards stuck over 7 days", () => {
    // Arrange
    const applications = [
      application({ id: 1, stage_kind: "in_progress", days_in_stage: 30 }),
      application({ id: 2, stage_kind: "in_progress", days_in_stage: 8 }),
      application({ id: 3, stage_kind: "in_progress", days_in_stage: 7 }),
      application({
        id: 4,
        stage_kind: "in_progress",
        submitted_at: local(7).toISOString(), // Monday of this week
      }),
      application({
        id: 5,
        stage_kind: "recommended",
        days_in_stage: 40,
        submitted_at: local(6).toISOString(), // last Sunday
      }),
    ];
    const interviews = [
      { scheduled_at: local(7, 9).toISOString(), status: "completed" as const },
      {
        scheduled_at: local(13, 9).toISOString(),
        status: "scheduled" as const,
      },
      {
        scheduled_at: local(10, 9).toISOString(),
        status: "cancelled" as const,
      },
      {
        scheduled_at: local(14, 9).toISOString(),
        status: "scheduled" as const,
      },
    ];
    const letterDates = [local(8).toISOString(), local(5).toISOString()];

    // Act
    const health = computePipelineHealth({
      applications,
      interviews,
      letterDates,
      now: NOW,
    });

    // Assert
    expect(health.activeCount).toBe(4);
    expect(health.submissionsThisWeek).toBe(1);
    expect(health.interviewsThisWeek).toBe(2);
    expect(health.lettersThisWeek).toBe(1);
    expect(health.stuck.map((row) => row.id)).toEqual([1, 2]);
  });
});

describe("stageChips", () => {
  it("lists the job's non-empty stages in pipeline order without rejected", () => {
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
  it("points to the job page with the application panel open", () => {
    expect(applicationPath(4, 12)).toBe("/jobs/4/show?application=12");
  });
});
