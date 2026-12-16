import type { Job } from "../types";

/** Columns a copy keeps from the original (never summary columns or the owner) */
const COPIED_FIELDS = [
  "company_id",
  "decision_maker_id",
  "hiring_manager_id",
  "job_type_id",
  "pipeline_id",
  "position_code",
  "who_can_apply",
  "is_public",
  "location",
  "workplace",
  "employment_type",
  "salary_min",
  "salary_max",
  "fee_percent",
  "openings",
  "skills",
  "description",
] as const satisfies readonly (keyof Job)[];

/**
 * Data of "Duplicate as new": the same details as an Active vacancy that
 * nobody works yet. A Filled or Cancelled vacancy is never reopened (D7).
 */
export const getDuplicateVacancyData = (
  job: Job,
  today: string = new Date().toISOString().slice(0, 10),
): Omit<Job, "id"> => ({
  ...(Object.fromEntries(
    COPIED_FIELDS.map((field) => [field, job[field]]),
  ) as Pick<Job, (typeof COPIED_FIELDS)[number]>),
  title: `${job.title} (2)`,
  status: "active",
  sales_id: null,
  closed_at: null,
  closure_reason: null,
  opened_at: today,
  created_at: new Date().toISOString(),
});
