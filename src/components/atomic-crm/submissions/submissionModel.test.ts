import type { Submission } from "../types";
import { getPeriodStart, toSubmissionCsvRows } from "./submissionModel";

const buildSubmission = (overrides: Partial<Submission> = {}): Submission => ({
  id: 1,
  job_id: 10,
  contact_id: 20,
  stage_id: 30,
  submitted_at: "2026-12-01T09:00:00.000Z",
  submitted_by: 1,
  first_name: "Ada",
  last_name: "Lovelace",
  job_title: "Backend engineer",
  company_id: 5,
  company_name: "Acme",
  submitted_by_name: "Jane Doe",
  stage_name: "Client review",
  stage_kind: "submitted",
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
      "Current stage": "Client review",
    });
  });
});
