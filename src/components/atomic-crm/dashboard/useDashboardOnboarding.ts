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
  return {
    isPending: candidates.isPending || vacancies.isPending || units.isPending,
    isNewAccount: !vacancies.total && !candidates.total,
    hasUnit: !!units.total,
    firstVacancyId: vacancies.data?.[0]?.id,
  };
};
