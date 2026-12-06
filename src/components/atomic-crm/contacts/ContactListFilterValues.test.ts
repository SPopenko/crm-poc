import { describe, expect, it } from "vitest";

import {
  availabilityFilter,
  getTopSkills,
  parseSkillsFilterValue,
  toggleSkillFilter,
  toSkillsFilterValue,
} from "./ContactListFilterValues";

describe("skills filter", () => {
  it("round-trips skills with dots, spaces and pluses", () => {
    const skills = ["Node.js", "Machine learning", "C++"];

    expect(parseSkillsFilterValue(toSkillsFilterValue(skills))).toEqual(skills);
  });

  it("adds a skill to the selection, then removes the filter with the last one", () => {
    const withReact = toggleSkillFilter({ status: "new" }, "React");
    const withBoth = toggleSkillFilter(withReact, "Go");
    const withoutReact = toggleSkillFilter(withBoth, "React");
    const empty = toggleSkillFilter(withoutReact, "Go");

    expect(withBoth).toEqual({
      status: "new",
      "skills@cs": '{"React","Go"}',
    });
    expect(withoutReact).toEqual({ status: "new", "skills@cs": '{"Go"}' });
    expect(empty).toEqual({ status: "new" });
  });
});

describe("availabilityFilter", () => {
  it("keeps candidates available on or before the end of the window", () => {
    const today = new Date(2026, 11, 6);

    expect(availabilityFilter(0, today)).toEqual({
      "available_from@lte": "2026-12-06",
    });
    expect(availabilityFilter(30, today)).toEqual({
      "available_from@lte": "2027-01-05",
    });
  });
});

describe("getTopSkills", () => {
  it("ranks skills by how many candidates have them", () => {
    const top = getTopSkills(
      [
        { skills: ["Go", "React"] },
        { skills: ["React"] },
        { skills: ["Python", "Go", "React"] },
        { skills: null },
      ],
      2,
    );

    expect(top).toEqual(["React", "Go"]);
  });
});
