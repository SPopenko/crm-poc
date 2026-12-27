import type { Submission } from "../types";
import { getPeriodStart, toSubmissionCsvRows } from "./submissionModel";

const buildSubmission = (overrides: Partial<Submission> = {}): Submission => ({
  id: 1,
  vacancy_id: 10,
  candidate_id: 20,
  stage_id: 30,
  submitted_at: "2026-12-01T09:00:00.000Z",
  submitted_by: 1,
  first_name: "Ada",
  last_name: "Lovelace",
  vacancy_title: "Backend engineer",
  unit_id: 5,
  unit_name: "Acme",
  submitted_by_name: "Jane Doe",
  stage_name: "Interview",
  stage_kind: "in_progress",
  ...overrides,
});

describe("getPeriodStart", () => {
  it("starts 'this week' seven days ago at midnight", () => {
    const now = new Date(2026, 11, 10, 15, 30);

    const start = new Date(getPeriodStart("week", now));

    expect(start).toEqual(new Date(2026, 11, 3, 0, 0, 0, 0));
  });

  it("starts 'last 90 days' ninety days ago", () => {
    const now = new Date(2026, 11, 10, 15, 30);

    const start = new Date(getPeriodStart("90days", now));

    expect(start).toEqual(new Date(2026, 8, 11, 0, 0, 0, 0));
  });
});

describe("toSubmissionCsvRows", () => {
  it("exports the columns visible in the table", () => {
    const [row] = toSubmissionCsvRows([buildSubmission()]);

    expect(row).toEqual({
      "Submitted on": "2026-12-01",
      Candidate: "Ada Lovelace",
      Vacancy: "Backend engineer",
      Unit: "Acme",
      "Submitted by": "Jane Doe",
      "Current stage": "Interview",
    });
  });
});
