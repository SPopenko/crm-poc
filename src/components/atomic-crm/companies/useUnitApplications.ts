import { useGetList } from "ra-core";

import type { ApplicationSummary, Company } from "../types";

const MAX_UNIT_APPLICATIONS = 2000;

/** Applications of the unit, shared by the vacancies tab and the side panel */
export const useUnitApplications = (companyId?: Company["id"]) =>
  useGetList<ApplicationSummary>(
    "applications_summary",
    {
      filter: { company_id: companyId },
      pagination: { page: 1, perPage: MAX_UNIT_APPLICATIONS },
      sort: { field: "id", order: "ASC" },
    },
    { enabled: companyId != null },
  );
