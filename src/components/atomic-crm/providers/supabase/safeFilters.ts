/** PostgREST query parameters that are not filters */
const RESERVED = [
  "select",
  "order",
  "limit",
  "offset",
  "columns",
  "on_conflict",
];

const isUnsafe = (key: string, value: unknown): boolean => {
  // "name@" sends the value as a raw query parameter
  if (key.endsWith("@")) return true;
  const name = key.split("@")[0].split(".")[0];
  if (RESERVED.includes(name) || key === "or" || key === "and") return true;
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return Object.entries(value).some(([k, v]) => isUnsafe(k, v));
  }
  return false;
};

/**
 * List filters can come from a link, so keys that would change the query
 * itself (columns, order, paging) are dropped.
 */
export const toSafeFilter = (
  filter: Record<string, unknown> = {},
): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(filter).filter(([key, value]) => !isUnsafe(key, value)),
  );
