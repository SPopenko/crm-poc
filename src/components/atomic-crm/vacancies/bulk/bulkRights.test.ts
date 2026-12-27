import type { VacancySummary } from "../../types";
import { partitionForClose, partitionForEdit } from "./bulkRights";

const vacancy = (id: number, overrides: Partial<VacancySummary>) =>
  ({ id, status: "active", staff_id: null, ...overrides }) as VacancySummary;

const vacancies = [
  vacancy(1, { staff_id: 10 }),
  vacancy(2, { staff_id: 11 }),
  vacancy(3, { staff_id: null }),
  vacancy(4, { staff_id: 10, status: "filled" }),
];

const ids = (list: VacancySummary[]) => list.map((item) => item.id);

describe("bulk rights", () => {
  const recruiter = { id: 10, administrator: false };
  const admin = { id: 99, administrator: true };

  it("closes only the Active vacancies the recruiter works", () => {
    const { allowed, skipped } = partitionForClose(vacancies, recruiter);

    expect(ids(allowed)).toEqual([1]);
    expect(ids(skipped)).toEqual([2, 3, 4]);
  });

  it("lets an administrator close every Active vacancy", () => {
    expect(ids(partitionForClose(vacancies, admin).allowed)).toEqual([1, 2, 3]);
  });

  it("lets a recruiter take unassigned vacancies for themselves but not reassign others", () => {
    const { allowed, skipped } = partitionForEdit(vacancies, recruiter, 10);

    expect(ids(allowed)).toEqual([1, 3]);
    expect(ids(skipped)).toEqual([2, 4]);
  });

  it("keeps a recruiter from giving a vacancy to someone else", () => {
    expect(ids(partitionForEdit(vacancies, recruiter, 11).allowed)).toEqual([]);
  });
});
