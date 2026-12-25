// @vitest-environment node
import { describe, it, expect } from "vitest";
import {
  createUsageLimiter,
  MAX_CONCURRENT,
  MAX_PER_MINUTE,
} from "./usageLimits";

describe("createUsageLimiter (BS-F49)", () => {
  it("refuses more statements at once until one ends, per user", () => {
    const limiter = createUsageLimiter();
    const held = Array.from({ length: MAX_CONCURRENT }, () =>
      limiter.acquire("a"),
    );

    expect(limiter.acquire("a")).toHaveProperty("error");
    expect(limiter.acquire("b")).toHaveProperty("release");
    (held[0] as { release: () => void }).release();
    expect(limiter.acquire("a")).toHaveProperty("release");
  });

  it("refuses more statements per minute, then allows them again", () => {
    let time = 0;
    const limiter = createUsageLimiter(() => time);
    for (let count = 0; count < MAX_PER_MINUTE; count += 1) {
      (limiter.acquire("a") as { release: () => void }).release();
    }

    expect(limiter.acquire("a")).toHaveProperty("error");
    time = 60_000;
    expect(limiter.acquire("a")).toHaveProperty("release");
  });
});
