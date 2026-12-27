import { describe, expect, it } from "vitest";

import {
  formatSalaryRange,
  getFilledLabelArgs,
  getNewVacancyDefaults,
  getMiniBarSegments,
  isClosingStatus,
  matchesCandidateSearch,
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

describe("matchesCandidateSearch", () => {
  const candidate = {
    first_name: "Ada",
    last_name: "Lovelace",
    title: "Staff Engineer",
    skills: ["Rust", "Analytics"],
    candidate_code: "UA-104552-c",
    phone_jsonb: [{ number: "+380 50 123 4567", type: "Work" as const }],
  };

  it("matches on name, title and skill, all terms required", () => {
    expect(matchesCandidateSearch(candidate, "lovelace")).toBe(true);
    expect(matchesCandidateSearch(candidate, "staff")).toBe(true);
    expect(matchesCandidateSearch(candidate, "ada rust")).toBe(true);
    expect(matchesCandidateSearch(candidate, "ada python")).toBe(false);
  });

  it("matches on the candidate ID, a phone number and a tag name", () => {
    expect(matchesCandidateSearch(candidate, "ua-104552")).toBe(true);
    expect(matchesCandidateSearch(candidate, "123 4567")).toBe(true);
    expect(matchesCandidateSearch(candidate, "fpv", ["FPV"])).toBe(true);
    expect(matchesCandidateSearch(candidate, "fpv")).toBe(false);
  });

  it("matches everyone on an empty search", () => {
    expect(matchesCandidateSearch(candidate, "  ")).toBe(true);
  });
});

describe("vacancy facts", () => {
  it("reports how many openings are filled", () => {
    expect(getFilledLabelArgs({ placed_count: 1, openings: 2 })).toEqual({
      filled: 1,
      openings: 2,
    });
  });

  it("formats a salary range and leaves it empty without bounds", () => {
    expect(formatSalaryRange(60000, 80000, "en-US")).toBe("60,000 – 80,000");
    expect(formatSalaryRange(null, 80000, "en-US")).toBe("≤ 80,000");
    expect(formatSalaryRange(null, null)).toBeNull();
  });

  it("only filled and cancelled close a vacancy", () => {
    expect(isClosingStatus("filled")).toBe(true);
    expect(isClosingStatus("cancelled")).toBe(true);
    expect(isClosingStatus("active")).toBe(false);
  });
});
