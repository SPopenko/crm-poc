import type { Identifier } from "ra-core";

import {
  canUpdateVacancy,
  canWorkVacancy,
  type Recruiter,
} from "../../providers/commons/vacancyRules";
import type { VacancySummary } from "../../types";

export interface Partitioned {
  allowed: VacancySummary[];
  skipped: VacancySummary[];
}

const split = (
  vacancies: VacancySummary[],
  isAllowed: (vacancy: VacancySummary) => boolean,
): Partitioned => ({
  allowed: vacancies.filter(isAllowed),
  skipped: vacancies.filter((vacancy) => !isAllowed(vacancy)),
});

/** Closing: Active vacancies the recruiter works (or any, for an administrator) */
export const partitionForClose = (
  vacancies: VacancySummary[],
  recruiter: Recruiter,
): Partitioned =>
  split(
    vacancies,
    (vacancy) =>
      vacancy.status === "active" && canWorkVacancy(vacancy, recruiter),
  );

/** Editing the recruiter and the public flag: Active vacancies the recruiter may touch */
export const partitionForEdit = (
  vacancies: VacancySummary[],
  recruiter: Recruiter,
  nextStaffId: Identifier | null | undefined,
): Partitioned =>
  split(
    vacancies,
    (vacancy) =>
      vacancy.status === "active" &&
      canUpdateVacancy(
        vacancy,
        nextStaffId === undefined ? vacancy : { staff_id: nextStaffId },
        recruiter,
      ),
  );
