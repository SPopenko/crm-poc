import { describe, expect, it } from "vitest";

import {
  formatCandidateId,
  getCandidateIdPrefix,
  issueNextCandidateId,
} from "./candidateId";

describe("candidate IDs", () => {
  it("formats Ukrainian IDs with a Luhn check digit", () => {
    expect(formatCandidateId("UA", 1)).toBe("UA-000001-8");
    expect(formatCandidateId("UA", 2)).toBe("UA-000002-6");
    expect(formatCandidateId("UA", 4127)).toBe("UA-004127-7");
  });

  it("formats foreign IDs with a check letter", () => {
    expect(formatCandidateId("FN", 1)).toBe("FN-000001-G");
    expect(formatCandidateId("FN", 213)).toBe("FN-000213-J");
  });

  it("gives Ukrainian IDs to Ukrainian citizens and to a missing citizenship", () => {
    expect(getCandidateIdPrefix("UA")).toBe("UA");
    expect(getCandidateIdPrefix(" ukraine ")).toBe("UA");
    expect(getCandidateIdPrefix(null)).toBe("UA");
    expect(getCandidateIdPrefix("PL")).toBe("FN");
  });

  it("issues from separate sequences and never reuses an alias", () => {
    const codes = ["UA-000001-8", "UA-000002-6", "FN-000001-G"];

    expect(issueNextCandidateId("UA", codes)).toBe("UA-000003-4");
    expect(issueNextCandidateId("PL", codes)).toBe("FN-000002-N");
    // a merged-away ID is passed in as an alias and still counts
    expect(issueNextCandidateId("UA", [...codes, "UA-000009-7"])).toBe(
      "UA-000010-9",
    );
  });
});
