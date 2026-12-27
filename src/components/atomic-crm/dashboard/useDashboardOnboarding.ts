import { useGetList } from "ra-core";

import type { Unit, Candidate, Vacancy } from "../types";

const FIRST = { page: 1, perPage: 1 };

/**
 * Whether the account is new (no vacancy and no candidate yet), and how far the
 * onboarding steps got. Counts the whole team's data, not the scope.
 */
export const useDashboardOnboarding = () => {
  const candidates = useGetList<Candidate>("candidates", { pagination: FIRST });
  const vacancies = useGetList<Vacancy>("vacancies", {
    pagination: FIRST,
    sort: { field: "id", order: "ASC" },
  });
  const units = useGetList<Unit>("units", { pagination: FIRST });
  const hasRecords = !!vacancies.total || !!candidates.total;
  // the units only matter to the first steps, which an account with records skips
  const failed = hasRecords
    ? []
    : [candidates, vacancies, units].filter((query) => query.isLoadingError);
  return {
    isPending: candidates.isPending || vacancies.isPending || units.isPending,
    // one record is enough to tell; without any, every request must answer
    isUnknown: failed.length > 0,
    retry: () => failed.forEach((query) => void query.refetch()),
    isNewAccount: vacancies.total === 0 && candidates.total === 0,
    hasUnit: !!units.total,
    firstVacancyId: vacancies.data?.[0]?.id,
  };
};
