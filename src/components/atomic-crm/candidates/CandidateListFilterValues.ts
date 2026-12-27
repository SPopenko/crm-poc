import { addDays, format } from "date-fns";

/**
 * Filter values of the candidates list, in the ra-data-postgrest syntax that
 * the FakeRest adapter also understands. Kept pure so the rail, the mobile
 * summary and the tests build exactly the same filters.
 */

export const SKILLS_FILTER = "skills@cs";
/** The candidate's city and location together */
export const LOCATION_FILTER = "location_text@ilike";
export const AVAILABILITY_FILTER = "available_from@lte";
/** Active applications: in a stage that is neither recommended nor declined */
export const PIPELINE_FILTERS = {
  in: { "active_applications@gt": 0 },
  out: { "active_applications@eq": 0 },
} as const;

/** Ukrainian citizens, or everyone else (a missing citizenship counts as neither) */
export const CITIZENSHIP_FILTERS = {
  ukrainian: { citizenship: "UA" },
  foreign: { "citizenship@neq": "UA" },
} as const;

export const AVAILABILITY_WINDOWS = [
  { days: 0, key: "now", label: "Now" },
  { days: 30, key: "30_days", label: "Within 30 days" },
  { days: 90, key: "90_days", label: "Within 90 days" },
] as const;

/** Postgres array literal, every value quoted: {"React","Node.js"} */
export const toSkillsFilterValue = (skills: string[]): string =>
  `{${skills.map((skill) => `"${skill.replace(/"/g, "")}"`).join(",")}}`;

export const parseSkillsFilterValue = (value: unknown): string[] => {
  if (typeof value !== "string" || !value.startsWith("{")) return [];
  return value
    .slice(1, -1)
    .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
    .map((skill) => skill.trim().replace(/^"|"$/g, ""))
    .filter(Boolean);
};

/** Adds or removes one skill; candidates must have every selected skill. */
export const toggleSkillFilter = (
  filterValues: Record<string, unknown>,
  skill: string,
): Record<string, unknown> => {
  const current = parseSkillsFilterValue(filterValues[SKILLS_FILTER]);
  const next = current.includes(skill)
    ? current.filter((value) => value !== skill)
    : [...current, skill];
  const { [SKILLS_FILTER]: _previous, ...rest } = filterValues;
  return next.length
    ? { ...rest, [SKILLS_FILTER]: toSkillsFilterValue(next) }
    : rest;
};

/** Available now, or within `days`: available_from on or before that date. */
export const availabilityFilter = (
  days: number,
  today: Date = new Date(),
): Record<string, string> => ({
  [AVAILABILITY_FILTER]: format(addDays(today, days), "yyyy-MM-dd"),
});
