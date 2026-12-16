import { isRecommendedKind } from "../pipelines/stageKinds";
import type { Submission } from "../types";

const DAY_MS = 24 * 60 * 60 * 1000;

export type SubmissionPeriod = "week" | "month" | "90days";

const PERIOD_DAYS: Record<SubmissionPeriod, number> = {
  week: 7,
  month: 30,
  "90days": 90,
};

/** Start of a period filter, as a submitted_at@gte value (start of that day) */
export const getPeriodStart = (
  period: SubmissionPeriod,
  now: Date = new Date(),
): string => {
  const start = new Date(now.getTime() - PERIOD_DAYS[period] * DAY_MS);
  start.setHours(0, 0, 0, 0);
  return start.toISOString();
};

export const getDaysSinceSubmission = (
  submittedAt: string,
  now: Date = new Date(),
): number =>
  Math.max(
    0,
    Math.floor((now.getTime() - new Date(submittedAt).getTime()) / DAY_MS),
  );

export const getCandidateName = (
  submission: Pick<Submission, "first_name" | "last_name">,
): string =>
  [submission.first_name, submission.last_name].filter(Boolean).join(" ");

/** Stage kinds a submission has reached an interview from */
const INTERVIEW_OR_LATER = new Set(["interview", "offer", "placed"]);

export interface SubmissionSummary {
  submissions: number;
  interviews: number;
  placements: number;
  /** placements / submissions, in percent with one decimal */
  conversion: number;
}

/**
 * "107 submissions · 23 interviews · 6 placements (conversion 5.6%)".
 * Interviews counts submissions currently at the interview stage or beyond;
 * placements counts those in the placed stage.
 */
export const summarizeSubmissions = (
  submissions: Pick<Submission, "stage_kind">[],
): SubmissionSummary => {
  const interviews = submissions.filter((s) =>
    INTERVIEW_OR_LATER.has(s.stage_kind),
  ).length;
  const placements = submissions.filter((s) =>
    isRecommendedKind(s.stage_kind),
  ).length;
  const conversion = submissions.length
    ? Math.round((placements / submissions.length) * 1000) / 10
    : 0;
  return {
    submissions: submissions.length,
    interviews,
    placements,
    conversion,
  };
};

/** CSV rows with the same columns the table shows */
export const toSubmissionCsvRows = (
  submissions: Submission[],
  now: Date = new Date(),
) =>
  submissions.map((submission) => ({
    "Submitted on": submission.submitted_at.slice(0, 10),
    Candidate: getCandidateName(submission),
    Job: submission.job_title,
    Client: submission.company_name ?? "",
    "Submitted by": submission.submitted_by_name ?? "",
    "Current stage": submission.stage_name,
    "Days since": getDaysSinceSubmission(submission.submitted_at, now),
  }));
