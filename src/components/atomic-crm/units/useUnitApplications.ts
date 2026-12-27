import { useAllRecords } from "../misc/useAllRecords";
import type { ApplicationSummary, Unit } from "../types";

/** Applications of the unit, shared by the vacancies tab and the side panel */
export const useUnitApplications = (unitId?: Unit["id"]) =>
  useAllRecords<ApplicationSummary>(
    "applications_summary",
    { unit_id: unitId },
    unitId != null,
  );
