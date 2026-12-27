import { useVacancyPermissions } from "../vacancies/useVacancyPermissions";
import type { ApplicationSummary } from "../types";

/** Vacancy permissions of an application: the panel follows the board's rule */
export const useApplicationPermissions = (
  application: Pick<ApplicationSummary, "vacancy_staff_id" | "vacancy_status">,
) =>
  useVacancyPermissions({
    staff_id: application.vacancy_staff_id,
    status: application.vacancy_status,
  });
