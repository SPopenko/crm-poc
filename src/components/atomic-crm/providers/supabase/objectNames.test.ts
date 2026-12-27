import { describe, expect, it } from "vitest";

import { isSafeObjectName, safeExtension } from "./objectNames";

describe("storage object names", () => {
  it("accepts plain names only", () => {
    expect(isSafeObjectName("0.123.pdf")).toBe(true);
    for (const name of ["a/b", "../a", "..", "a%2e", "a?b", "a#b", "a\\b"]) {
      expect(isSafeObjectName(name)).toBe(false);
    }
  });

  it("keeps a plain extension only", () => {
    expect(safeExtension("cv.final.pdf")).toBe(".pdf");
    expect(safeExtension("cv")).toBe("");
    for (const name of ["a.x%y", "a.p?q", "a.x/y"]) {
      expect(safeExtension(name)).toBe("");
    }
  });
});
