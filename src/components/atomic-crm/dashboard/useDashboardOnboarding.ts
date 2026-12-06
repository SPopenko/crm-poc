import { useGetList } from "ra-core";

import type { Company, Contact, Job } from "../types";

const FIRST = { page: 1, perPage: 1 };

/**
 * Whether the account is new (no job and no candidate yet), and how far the
 * onboarding steps got. Counts the whole team's data, not the scope.
 */
export const useDashboardOnboarding = () => {
  const contacts = useGetList<Contact>("contacts", { pagination: FIRST });
  const jobs = useGetList<Job>("jobs", {
    pagination: FIRST,
    sort: { field: "id", order: "ASC" },
  });
  const companies = useGetList<Company>("companies", { pagination: FIRST });
  return {
    isPending: contacts.isPending || jobs.isPending || companies.isPending,
    isNewAccount: !jobs.total && !contacts.total,
    hasClient: !!companies.total,
    firstJobId: jobs.data?.[0]?.id,
  };
};
