import { describe, expect, it } from "vitest";

import { escapeCsvRecord, unescapeCsvCell } from "./csv";

describe("CSV cells", () => {
  it("shows text that looks like a formula as text", () => {
    expect(
      escapeCsvRecord({
        name: "=1+1",
        phone: "+380 50",
        nested: { list: ["@a", "-b", "Ana"] },
        count: -1,
      }),
    ).toEqual({
      name: "'=1+1",
      phone: "'+380 50",
      nested: { list: ["'@a", "'-b", "Ana"] },
      count: -1,
    });
  });

  it("reads an exported cell back unchanged", () => {
    expect(unescapeCsvCell("'+380 50")).toBe("+380 50");
    expect(unescapeCsvCell("'quoted'")).toBe("'quoted'");
  });
});
