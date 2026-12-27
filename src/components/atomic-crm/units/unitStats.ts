import { isRecommendedKind } from "../pipelines/stageKinds";
import type { ApplicationSummary } from "../types";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface UnitQuarterStats {
  submitted: number;
  recommended: number;
  /** recommended / submitted, in whole percent; null with no submission */
  recommendRate: number | null;
  /** Median days from the candidate applying to being submitted for interview */
  medianDaysToInterview: number | null;
}

export const getQuarterStart = (now: Date = new Date()): Date =>
  new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);

const median = (values: number[]): number | null => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
};

/** This quarter's numbers of a unit, from its applications */
export const computeUnitQuarterStats = (
  applications: Pick<
    ApplicationSummary,
    "submitted_at" | "created_at" | "stage_kind"
  >[],
  now: Date = new Date(),
): UnitQuarterStats => {
  const start = getQuarterStart(now).getTime();
  const submitted = applications.filter(
    (application) =>
      application.submitted_at &&
      new Date(application.submitted_at).getTime() >= start,
  );
  const recommended = submitted.filter((application) =>
    isRecommendedKind(application.stage_kind),
  ).length;
  const days = submitted.flatMap((application) =>
    application.created_at
      ? [
          Math.max(
            0,
            Math.round(
              (new Date(application.submitted_at as string).getTime() -
                new Date(application.created_at).getTime()) /
                DAY_MS,
            ),
          ),
        ]
      : [],
  );
  return {
    submitted: submitted.length,
    recommended,
    recommendRate: submitted.length
      ? Math.round((recommended / submitted.length) * 100)
      : null,
    medianDaysToInterview: median(days),
  };
};

/** Recommended candidates per vacancy: the openings filled so far */
export const countFilledByVacancy = (
  applications: Pick<ApplicationSummary, "vacancy_id" | "stage_kind">[],
): Map<string, number> => {
  const filled = new Map<string, number>();
  for (const application of applications) {
    if (!isRecommendedKind(application.stage_kind)) continue;
    const key = String(application.vacancy_id);
    filled.set(key, (filled.get(key) ?? 0) + 1);
  }
  return filled;
};
