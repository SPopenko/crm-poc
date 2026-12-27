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

export const getCandidateName = (
  submission: Pick<Submission, "first_name" | "last_name">,
): string =>
  [submission.first_name, submission.last_name].filter(Boolean).join(" ");

/** CSV rows with the same columns the table shows */
export const toSubmissionCsvRows = (submissions: Submission[]) =>
  submissions.map((submission) => ({
    "Submitted on": submission.submitted_at.slice(0, 10),
    Candidate: getCandidateName(submission),
    Vacancy: submission.vacancy_title,
    Unit: submission.unit_name ?? "",
    "Submitted by": submission.submitted_by_name ?? "",
    "Current stage": submission.stage_name,
  }));
