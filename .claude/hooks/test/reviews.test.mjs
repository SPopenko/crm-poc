// Unit tests for the review-verdict path resolution (lib/reviews.mjs): the
// quality-reviewer's synchronous flag write and the hooks that read/clear it
// must agree on <session_dir>/reviews.

import { describe, test, expect } from "vitest";
import { reviewsDir, reviewFlag } from "../lib/reviews.mjs";

describe("reviews path resolution", () => {
  test("puts the flags under ctx.sessionDir", () => {
    const ctx = { sessionDir: "/tmp/_app/uuid" };
    expect(reviewsDir(ctx)).toBe("/tmp/_app/uuid/reviews");
    expect(reviewFlag(ctx, "TASK-001", "quality-reviewer")).toBe(
      "/tmp/_app/uuid/reviews/TASK-001-quality-reviewer",
    );
  });
});
