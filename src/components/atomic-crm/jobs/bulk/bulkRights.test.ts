import type { JobSummary } from "../../types";
import { partitionForClose, partitionForEdit } from "./bulkRights";

const job = (id: number, overrides: Partial<JobSummary>) =>
  ({ id, status: "active", sales_id: null, ...overrides }) as JobSummary;

const jobs = [
  job(1, { sales_id: 10 }),
  job(2, { sales_id: 11 }),
  job(3, { sales_id: null }),
  job(4, { sales_id: 10, status: "filled" }),
];

const ids = (list: JobSummary[]) => list.map((item) => item.id);

describe("bulk rights", () => {
  const recruiter = { id: 10, administrator: false };
  const admin = { id: 99, administrator: true };

  it("closes only the Active vacancies the recruiter works", () => {
    const { allowed, skipped } = partitionForClose(jobs, recruiter);

    expect(ids(allowed)).toEqual([1]);
    expect(ids(skipped)).toEqual([2, 3, 4]);
  });

  it("lets an administrator close every Active vacancy", () => {
    expect(ids(partitionForClose(jobs, admin).allowed)).toEqual([1, 2, 3]);
  });

  it("lets a recruiter take unassigned vacancies for themselves but not reassign others", () => {
    const { allowed, skipped } = partitionForEdit(jobs, recruiter, 10);

    expect(ids(allowed)).toEqual([1, 3]);
    expect(ids(skipped)).toEqual([2, 4]);
  });

  it("keeps a recruiter from giving a vacancy to someone else", () => {
    expect(ids(partitionForEdit(jobs, recruiter, 11).allowed)).toEqual([]);
  });
});
