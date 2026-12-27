import type { SortPayload } from "ra-core";

/** Columns the `q` filter searches, per resource */
const SEARCHED_COLUMNS: Record<string, readonly string[]> = {
  staff: ["first_name", "last_name"],
  candidates: [
    "first_name",
    "last_name",
    "unit_name",
    "title",
    "email_fts",
    "phone_fts",
    "background",
    "current_company",
    "location_text",
  ],
  candidates_summary: ["first_name", "last_name"],
  units: ["name", "phone_number", "website", "city"],
  vacancies_summary: ["title", "position_code", "skills_text"],
};

// these characters are part of the syntax of an "or" filter
const FILTER_SYNTAX = /[,()"\\]/g;

/**
 * Replaces `q` with the condition "every word is in at least one of the
 * searched columns". It adds a raw PostgREST parameter, so it only takes a
 * filter that already went through `toSafeFilter`, which drops those.
 */
export const toSearchFilter = (
  resource: string,
  safeFilter: Record<string, unknown>,
): Record<string, unknown> => {
  const columns = SEARCHED_COLUMNS[resource];
  if (!columns || !safeFilter.q) return safeFilter;
  const { q, ...filter } = safeFilter;
  const words = String(q)
    .replace(FILTER_SYNTAX, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return filter;
  const clauses = words.map(
    (word) =>
      `or(${columns.map((column) => `${column}.ilike.*${word}*`).join(",")})`,
  );
  return { ...filter, "and@": `(${clauses.join(",")})` };
};

/**
 * Ends a sort with the id: rows with equal values otherwise have no fixed
 * order, and can repeat or go missing from one page to the next.
 */
export const withUniqueOrder = (
  sort?: SortPayload,
): SortPayload | undefined => {
  if (!sort?.field || sort.field === "id") return sort;
  const direction = sort.order === "DESC" ? "desc.nullslast" : "asc";
  // ra-data-postgrest prints the field unchanged, then appends ".asc"
  return { field: `${sort.field}.${direction},id`, order: "ASC" };
};
