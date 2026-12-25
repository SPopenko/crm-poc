export const OFFLINE_CACHE_KEY = "CRM_OFFLINE_SETTINGS";

/**
 * Resources that may be saved in the browser for offline use. Only settings:
 * records about people stay in memory, so nothing personal outlives the session.
 */
const PERSISTED_RESOURCES = new Set([
  "configuration",
  "pipelines",
  "pipeline_stages",
  "tags",
]);

export const isQueryPersisted = (query: {
  queryKey: readonly unknown[];
  state: { status: string };
}): boolean =>
  query.state.status === "success" &&
  PERSISTED_RESOURCES.has(String(query.queryKey[0]));
