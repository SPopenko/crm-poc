import { useAllRecords } from "../misc/useAllRecords";
import type { ApplicationSummary, Company } from "../types";

/** Applications of the unit, shared by the vacancies tab and the side panel */
export const useUnitApplications = (companyId?: Company["id"]) =>
  useAllRecords<ApplicationSummary>(
    "applications_summary",
    { company_id: companyId },
    companyId != null,
  );
