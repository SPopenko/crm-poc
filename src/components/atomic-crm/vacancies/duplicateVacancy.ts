import type { Vacancy } from "../types";

/** Columns a copy keeps from the original (never summary columns or the owner) */
const COPIED_FIELDS = [
  "unit_id",
  "decision_maker_id",
  "pipeline_id",
  "position_code",
  "who_can_apply",
  "is_public",
  "location",
  "workplace",
  "employment_type",
  "salary_min",
  "salary_max",
  "openings",
  "skills",
  "description",
] as const satisfies readonly (keyof Vacancy)[];

/**
 * Data of "Duplicate as new": the same details as an Active vacancy that
 * nobody works yet. A Filled or Cancelled vacancy is never reopened (D7).
 */
export const getDuplicateVacancyData = (
  vacancy: Vacancy,
  today: string = new Date().toISOString().slice(0, 10),
): Omit<Vacancy, "id"> => ({
  ...(Object.fromEntries(
    COPIED_FIELDS.map((field) => [field, vacancy[field]]),
  ) as Pick<Vacancy, (typeof COPIED_FIELDS)[number]>),
  title: `${vacancy.title} (2)`,
  status: "active",
  staff_id: null,
  closed_at: null,
  closure_reason: null,
  opened_at: today,
  created_at: new Date().toISOString(),
});
