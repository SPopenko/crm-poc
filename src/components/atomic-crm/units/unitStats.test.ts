import { computeUnitQuarterStats, countFilledByVacancy } from "./unitStats";

const NOW = new Date("2026-12-16T10:00:00Z");

const application = (
  overrides: Partial<Parameters<typeof computeUnitQuarterStats>[0][number]>,
) => ({
  submitted_at: "2026-11-10T00:00:00Z",
  created_at: "2026-11-01T00:00:00Z",
  stage_kind: "interview" as const,
  ...overrides,
});

describe("computeUnitQuarterStats", () => {
  it("counts submissions of this quarter, the recommended ones and the rate", () => {
    const stats = computeUnitQuarterStats(
      [
        application({ stage_kind: "recommended" }),
        application({ stage_kind: "declined" }),
        application({ stage_kind: "interview" }),
        application({ stage_kind: "recommended" }),
      ],
      NOW,
    );

    expect(stats).toMatchObject({
      submitted: 4,
      recommended: 2,
      recommendRate: 50,
    });
  });

  it("ignores applications not submitted or submitted in an earlier quarter", () => {
    const stats = computeUnitQuarterStats(
      [
        application({ submitted_at: null as unknown as string }),
        application({ submitted_at: "2026-06-30T00:00:00Z" }),
      ],
      NOW,
    );

    expect(stats).toEqual({
      submitted: 0,
      recommended: 0,
      recommendRate: null,
      medianDaysToInterview: null,
    });
  });

  it("takes the median days from applying to submission", () => {
    const stats = computeUnitQuarterStats(
      [
        application({ created_at: "2026-11-09T00:00:00Z" }),
        application({ created_at: "2026-11-05T00:00:00Z" }),
        application({ created_at: "2026-10-01T00:00:00Z" }),
      ],
      NOW,
    );

    expect(stats.medianDaysToInterview).toBe(5);
  });
});

describe("countFilledByVacancy", () => {
  it("counts only recommended candidates per vacancy", () => {
    const filled = countFilledByVacancy([
      { vacancy_id: 1, stage_kind: "recommended" },
      { vacancy_id: 1, stage_kind: "recommended" },
      { vacancy_id: 1, stage_kind: "interview" },
      { vacancy_id: 2, stage_kind: "declined" },
    ]);

    expect(filled.get("1")).toBe(2);
    expect(filled.has("2")).toBe(false);
  });
});
