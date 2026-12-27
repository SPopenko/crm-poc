import { describe, expect, it } from "vitest";

import { escapeCsvCell, escapeCsvRecord, unescapeCsvCell } from "./csv";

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

describe("CSV cells split by a spreadsheet", () => {
  const values = [
    "x;=1+1",
    'x; "=1+1',
    "x\r=1+1",
    "x\t@a",
    "x;;\n-1",
    "x;'=1",
    "=a;+b",
    "Ana; Berta",
    "a-b=c",
  ];

  it("leaves no part that starts a formula", () => {
    for (const value of values) {
      for (const part of escapeCsvCell(value).split(/[;\t\r\n]/)) {
        expect(part).not.toMatch(/^[\s"]*[=+\-@]/);
      }
    }
  });

  it("reads every escaped value back unchanged", () => {
    for (const value of values) {
      expect(unescapeCsvCell(escapeCsvCell(value))).toBe(value);
    }
  });
});
