// @vitest-environment node
import { describe, expect, it } from "vitest";

import { parseMergeRequest } from "./validate";

describe("parseMergeRequest", () => {
  it("reads two different candidates", () => {
    expect(parseMergeRequest({ loserId: 2, winnerId: "1" })).toEqual({
      loserId: 2,
      winnerId: 1,
    });
  });

  it("refuses to merge a candidate into itself", () => {
    expect(parseMergeRequest({ loserId: 5, winnerId: "5" })).toBeNull();
  });

  it("refuses a missing or malformed id", () => {
    expect(parseMergeRequest({ winnerId: 1 })).toBeNull();
    expect(parseMergeRequest({ loserId: "abc", winnerId: 1 })).toBeNull();
    expect(parseMergeRequest(null)).toBeNull();
  });
});
