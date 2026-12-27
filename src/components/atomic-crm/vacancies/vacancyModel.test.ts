import { describe, expect, it } from "vitest";

import {
  getFilledLabelArgs,
  getNewVacancyDefaults,
  getMiniBarSegments,
  isClosingStatus,
} from "./vacancyModel";

describe("getNewVacancyDefaults", () => {
  it("creates an active, public vacancy that no recruiter owns yet", () => {
    expect(getNewVacancyDefaults()).toMatchObject({
      status: "active",
      openings: 1,
      is_public: true,
      staff_id: null,
    });
  });

  it("preselects the unit it is opened from", () => {
    expect(getNewVacancyDefaults(7).unit_id).toBe(7);
  });
});

describe("getMiniBarSegments", () => {
  const stages = [
    { id: 12, name: "Tests", kind: "interview", position: 2 },
    { id: 10, name: "Applied", kind: "in_progress", position: 0 },
    { id: 13, name: "Declined", kind: "declined", position: 3 },
    { id: 11, name: "Interview", kind: "interview", position: 1 },
  ] as const;

  it("lists non-rejected stages in order with their counts", () => {
    const segments = getMiniBarSegments([...stages], { "10": 4, "12": 1 });

    expect(segments.map((s) => [s.name, s.count])).toEqual([
      ["Applied", 4],
      ["Interview", 0],
      ["Tests", 1],
    ]);
  });
});

describe("vacancy facts", () => {
  it("reports how many openings are filled", () => {
    expect(getFilledLabelArgs({ placed_count: 1, openings: 2 })).toEqual({
      filled: 1,
      openings: 2,
    });
  });

  it("only filled and cancelled close a vacancy", () => {
    expect(isClosingStatus("filled")).toBe(true);
    expect(isClosingStatus("cancelled")).toBe(true);
    expect(isClosingStatus("active")).toBe(false);
  });
});
