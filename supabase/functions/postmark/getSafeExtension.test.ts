import { describe, expect, it } from "vitest";
import { getSafeExtension } from "./getSafeExtension.ts";

describe("getSafeExtension", () => {
  it("keeps a plain extension", () => {
    expect(getSafeExtension("cv.final.PDF")).toBe(".PDF");
  });

  it.each(["a./b", "a.%2e%2e", "a.pdf?x=1", "noextension", "a.abcdefghij"])(
    "drops it for %s",
    (name) => {
      expect(getSafeExtension(name)).toBe("");
    },
  );
});
