import { useGetList } from "ra-core";

import type { Application, Company, Job } from "../types";

const FIRST = { page: 1, perPage: 1 };

/**
 * Whether the account is new (no candidate in any job yet), and how far the
 * onboarding steps got. Counts the whole team's data, not the scope.
 */
export const useDashboardOnboarding = () => {
  const applications = useGetList<Application>("applications", {
    pagination: FIRST,
  });
  const jobs = useGetList<Job>("jobs", {
    pagination: FIRST,
    sort: { field: "id", order: "ASC" },
  });
  const companies = useGetList<Company>("companies", { pagination: FIRST });
  return {
    isPending: applications.isPending || jobs.isPending || companies.isPending,
    isNewAccount: !applications.total,
    hasClient: !!companies.total,
    firstJobId: jobs.data?.[0]?.id,
  };
};
