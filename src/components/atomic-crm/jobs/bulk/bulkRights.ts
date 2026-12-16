import type { Identifier } from "ra-core";

import {
  canUpdateVacancy,
  canWorkVacancy,
  type Recruiter,
} from "../../providers/commons/vacancyRules";
import type { JobSummary } from "../../types";

export interface Partitioned {
  allowed: JobSummary[];
  skipped: JobSummary[];
}

const split = (
  jobs: JobSummary[],
  isAllowed: (job: JobSummary) => boolean,
): Partitioned => ({
  allowed: jobs.filter(isAllowed),
  skipped: jobs.filter((job) => !isAllowed(job)),
});

/** Closing: Active vacancies the recruiter works (or any, for an administrator) */
export const partitionForClose = (
  jobs: JobSummary[],
  recruiter: Recruiter,
): Partitioned =>
  split(
    jobs,
    (job) => job.status === "active" && canWorkVacancy(job, recruiter),
  );

/** Editing the recruiter and the public flag: Active vacancies the recruiter may touch */
export const partitionForEdit = (
  jobs: JobSummary[],
  recruiter: Recruiter,
  nextSalesId: Identifier | null | undefined,
): Partitioned =>
  split(
    jobs,
    (job) =>
      job.status === "active" &&
      canUpdateVacancy(
        job,
        nextSalesId === undefined ? job : { sales_id: nextSalesId },
        recruiter,
      ),
  );
