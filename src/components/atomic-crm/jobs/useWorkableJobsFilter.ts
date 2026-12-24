import { useCanAccess, useGetIdentity } from "ra-core";

/**
 * Open vacancies the signed-in recruiter may add candidates to: their own, or
 * any for an administrator. Not ready until the role and identity are known.
 */
export const useWorkableJobsFilter = () => {
  const { canAccess, isPending: isPendingRole } = useCanAccess({
    resource: "sales",
    action: "list",
  });
  const { identity } = useGetIdentity();
  return {
    isReady: !isPendingRole && identity != null,
    filter: {
      status: "active",
      ...(canAccess === true ? {} : { sales_id: identity?.id }),
    },
  };
};
