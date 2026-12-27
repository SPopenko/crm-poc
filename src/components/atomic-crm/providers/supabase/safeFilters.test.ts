import { describe, expect, it } from "vitest";

import { toSafeFilter } from "./safeFilters";

describe("toSafeFilter", () => {
  it("keeps the filters the screens use", () => {
    const filter = {
      status: "actively-looking",
      "tags@cs": "{1}",
      "intake->>reference@ilike": "A-1",
      "@or": { "first_name@ilike": "a", "last_name@ilike": "a" },
    };
    expect(toSafeFilter(filter)).toEqual(filter);
  });

  it("drops keys that would change the query itself", () => {
    expect(
      toSafeFilter({
        "select@": "a",
        select: "a",
        limit: 1,
        "order@eq": "id",
        nested: { "x@": "y" },
        status: "actively-looking",
      }),
    ).toEqual({ status: "actively-looking" });
  });
});
