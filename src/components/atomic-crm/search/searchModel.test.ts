import { describe, expect, it } from "vitest";

import {
  getSearchResultUrl,
  getSearchTerms,
  getSnippet,
  highlight,
  matchesAllTerms,
} from "./searchModel";

const matchedText = (text: string, query: string) =>
  highlight(text, getSearchTerms(query))
    .filter((part) => part.isMatch)
    .map((part) => part.text);

describe("highlight", () => {
  it("marks the start of each word a query term begins", () => {
    expect(matchedText("Thomas Anderson", "tho and")).toEqual(["Tho", "And"]);
  });

  it("ignores accents and case on both sides", () => {
    expect(matchedText("Hélène Électricité", "HELENE elec")).toEqual([
      "Hélène",
      "Élec",
    ]);
  });

  it("folds letters that have no accent to strip, like the database does", () => {
    expect(matchedText("Łódź, Straße, Œuvre", "lodz strasse oeu")).toEqual([
      "Łódź",
      "Straße",
      "Œu",
    ]);
  });

  it("does not mark a term found in the middle of a word", () => {
    expect(matchedText("Thomas", "homas")).toEqual([]);
  });

  it("keeps the whole text, in order, across the parts", () => {
    const parts = highlight("Call Thomas, then Anna", getSearchTerms("th an"));

    expect(parts.map((part) => part.text).join("")).toBe(
      "Call Thomas, then Anna",
    );
  });
});

describe("matchesAllTerms", () => {
  it("requires every term to start a word, folding letters like the database", () => {
    expect(
      matchesAllTerms("Søren Kierkegaard", getSearchTerms("soren kier")),
    ).toBe(true);
    expect(
      matchesAllTerms("Søren Kierkegaard", getSearchTerms("soren ren")),
    ).toBe(false);
  });
});

describe("getSnippet", () => {
  const description =
    "A family bakery founded in 1952, known across the region for its sourdough bread and its weekly farmers market stall near the station, run by the third generation of the Martin family since the late nineties.";

  it("returns an excerpt around a term the title does not show", () => {
    const snippet = getSnippet(
      "Boulangerie Martin",
      description,
      getSearchTerms("sourdough"),
    );

    expect(snippet).toContain("sourdough bread");
    expect(snippet?.startsWith("…")).toBe(true);
    expect(snippet?.endsWith("…")).toBe(true);
  });

  it("returns null when the title already shows every term", () => {
    expect(
      getSnippet("Boulangerie Martin", description, getSearchTerms("boul mar")),
    ).toBeNull();
  });

  it("shows an excerpt when the title has the term past its visible start", () => {
    const note =
      "Met Thomas at the farmers market. He wants a weekly delivery of sourdough loaves for his café.";

    const snippet = getSnippet(note, note, getSearchTerms("sourdough"));

    expect(snippet).toContain("delivery of sourdough loaves");
  });

  it("does not end an excerpt on the separator between two fields", () => {
    // the 60-character window after "Web" ends inside the long last field,
    // so the cut falls back to the space right after the " · "
    const content = `Web-enabled · Voluptate in nihil dolor sit amet. · ${"x".repeat(80)}`;

    const snippet = getSnippet("Rachel", content, getSearchTerms("web"));

    expect(snippet).toBe("Web-enabled · Voluptate in nihil dolor sit amet.…");
  });

  it("looks only for the terms missing from the title", () => {
    const snippet = getSnippet(
      "Boulangerie Martin",
      description,
      getSearchTerms("martin farmers"),
    );

    expect(snippet).toContain("farmers market");
  });
});

describe("getSearchResultUrl", () => {
  it("links a unit to its show page", () => {
    expect(
      getSearchResultUrl(
        {
          resource: "units",
          record_id: 7,
          candidate_id: null,
          vacancy_id: null,
        },
        false,
      ),
    ).toBe("/units/7/show");
  });

  it("links a candidate to its show page", () => {
    expect(
      getSearchResultUrl(
        {
          resource: "candidates",
          record_id: 3,
          candidate_id: 3,
          vacancy_id: null,
        },
        false,
      ),
    ).toBe("/candidates/3/show");
  });

  it("links a vacancy to its show page on desktop", () => {
    expect(
      getSearchResultUrl(
        {
          resource: "vacancies",
          record_id: 5,
          candidate_id: null,
          vacancy_id: 5,
        },
        false,
      ),
    ).toBe("/vacancies/5/show");
  });

  it("returns null for a vacancy on mobile, where no vacancy page exists", () => {
    expect(
      getSearchResultUrl(
        {
          resource: "vacancies",
          record_id: 5,
          candidate_id: null,
          vacancy_id: 5,
        },
        true,
      ),
    ).toBeNull();
  });

  it("opens a candidate on its details tab on mobile", () => {
    expect(
      getSearchResultUrl(
        {
          resource: "candidates",
          record_id: 3,
          candidate_id: 3,
          vacancy_id: null,
        },
        true,
      ),
    ).toBe("/candidates/3/show?tab=details");
  });

  it("links a task to the candidate it belongs to", () => {
    expect(
      getSearchResultUrl(
        {
          resource: "tasks",
          record_id: 11,
          candidate_id: 4,
          vacancy_id: null,
        },
        false,
      ),
    ).toBe("/candidates/4/show");
  });

  it("opens a task's candidate on its tasks tab on mobile", () => {
    expect(
      getSearchResultUrl(
        {
          resource: "tasks",
          record_id: 11,
          candidate_id: 4,
          vacancy_id: null,
        },
        true,
      ),
    ).toBe("/candidates/4/show?tab=tasks");
  });

  it("links a candidate note to the candidate page on desktop", () => {
    expect(
      getSearchResultUrl(
        {
          resource: "candidate_notes",
          record_id: 12,
          candidate_id: 4,
          vacancy_id: null,
        },
        false,
      ),
    ).toBe("/candidates/4/show");
  });

  it("links a candidate note to the note detail page on mobile", () => {
    expect(
      getSearchResultUrl(
        {
          resource: "candidate_notes",
          record_id: 12,
          candidate_id: 4,
          vacancy_id: null,
        },
        true,
      ),
    ).toBe("/candidates/4/notes/12");
  });

  it("links records whose parent id is 0", () => {
    // FakeRest generators assign array-index ids, so 0 is a real record.
    expect(
      getSearchResultUrl(
        { resource: "tasks", record_id: 0, candidate_id: 0, vacancy_id: null },
        false,
      ),
    ).toBe("/candidates/0/show");
    expect(
      getSearchResultUrl(
        {
          resource: "candidate_notes",
          record_id: 0,
          candidate_id: 0,
          vacancy_id: null,
        },
        true,
      ),
    ).toBe("/candidates/0/notes/0");
  });

  it("returns null when the parent record of a note or task is missing", () => {
    expect(
      getSearchResultUrl(
        {
          resource: "tasks",
          record_id: 11,
          candidate_id: null,
          vacancy_id: null,
        },
        false,
      ),
    ).toBeNull();
    expect(
      getSearchResultUrl(
        {
          resource: "candidate_notes",
          record_id: 12,
          candidate_id: null,
          vacancy_id: null,
        },
        false,
      ),
    ).toBeNull();
  });
});
