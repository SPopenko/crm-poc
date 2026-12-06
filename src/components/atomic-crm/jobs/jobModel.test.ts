import { describe, expect, it } from "vitest";

import {
  formatSalaryRange,
  getDefaultStageMapping,
  getFilledLabelArgs,
  getJobTypeDefaults,
  getMiniBarSegments,
  isClosingStatus,
  matchesCandidateSearch,
} from "./jobModel";

describe("getJobTypeDefaults", () => {
  it("prefills the pipeline and the employment type of the job type", () => {
    expect(
      getJobTypeDefaults({
        pipeline_id: 3,
        default_employment_type: "contract",
      }),
    ).toEqual({ pipeline_id: 3, employment_type: "contract" });
  });

  it("keeps the employment type when the job type has no default", () => {
    expect(
      getJobTypeDefaults({ pipeline_id: 3, default_employment_type: null }),
    ).toEqual({ pipeline_id: 3 });
  });
});

describe("getMiniBarSegments", () => {
  const stages = [
    { id: 12, name: "Offer", kind: "offer", position: 2 },
    { id: 10, name: "Applied", kind: "active", position: 0 },
    { id: 13, name: "Rejected", kind: "rejected", position: 3 },
    { id: 11, name: "Interview", kind: "interview", position: 1 },
  ] as const;

  it("lists non-rejected stages in order with their counts", () => {
    const segments = getMiniBarSegments([...stages], { "10": 4, "12": 1 });

    expect(segments.map((s) => [s.name, s.count])).toEqual([
      ["Applied", 4],
      ["Interview", 0],
      ["Offer", 1],
    ]);
  });
});

describe("matchesCandidateSearch", () => {
  const candidate = {
    first_name: "Ada",
    last_name: "Lovelace",
    title: "Staff Engineer",
    skills: ["Rust", "Analytics"],
  };

  it("matches on name, title and skill, all terms required", () => {
    expect(matchesCandidateSearch(candidate, "lovelace")).toBe(true);
    expect(matchesCandidateSearch(candidate, "staff")).toBe(true);
    expect(matchesCandidateSearch(candidate, "ada rust")).toBe(true);
    expect(matchesCandidateSearch(candidate, "ada python")).toBe(false);
  });

  it("matches everyone on an empty search", () => {
    expect(matchesCandidateSearch(candidate, "  ")).toBe(true);
  });
});

describe("getDefaultStageMapping", () => {
  const current = [
    { id: 1, kind: "active", position: 0 },
    { id: 2, kind: "interview", position: 1 },
    { id: 3, kind: "rejected", position: 2 },
  ] as const;
  const next = [
    { id: 20, kind: "active", position: 0 },
    { id: 21, kind: "submitted", position: 1 },
    { id: 22, kind: "rejected", position: 2 },
  ] as const;

  it("maps each stage to the first stage of the same kind, else the entry stage", () => {
    expect(getDefaultStageMapping([...current], [...next])).toEqual({
      "1": 20,
      "2": 20,
      "3": 22,
    });
  });
});

describe("job facts", () => {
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

  it("only filled and cancelled close a job", () => {
    expect(isClosingStatus("filled")).toBe(true);
    expect(isClosingStatus("cancelled")).toBe(true);
    expect(isClosingStatus("on_hold")).toBe(false);
  });
});
