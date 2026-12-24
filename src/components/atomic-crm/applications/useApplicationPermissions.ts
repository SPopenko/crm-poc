import { useVacancyPermissions } from "../jobs/useVacancyPermissions";
import type { ApplicationSummary } from "../types";

/** Vacancy permissions of an application: the panel follows the board's rule */
export const useApplicationPermissions = (
  application: Pick<ApplicationSummary, "job_sales_id" | "job_status">,
) =>
  useVacancyPermissions({
    sales_id: application.job_sales_id,
    status: application.job_status,
  });
