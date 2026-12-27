import { isQueryPersisted } from "./offlineCache";

const query = (resource: string, status = "success") => ({
  queryKey: [resource, "getList"],
  state: { status },
});

describe("isQueryPersisted", () => {
  it("saves settings", () => {
    expect(isQueryPersisted(query("pipeline_stages"))).toBe(true);
  });

  it.each([
    "candidates",
    "candidates_summary",
    "candidate_notes",
    "applications_summary",
  ])("keeps %s out of the browser storage", (resource) => {
    expect(isQueryPersisted(query(resource))).toBe(false);
  });

  it("skips failed queries", () => {
    expect(isQueryPersisted(query("tags", "error"))).toBe(false);
  });
});
