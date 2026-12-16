import { useCanAccess, useGetIdentity } from "ra-core";

import type { Recruiter } from "../../providers/commons/vacancyRules";

/** The signed-in recruiter as the vacancy rules see them, or null while loading */
export const useBulkRecruiter = (): Recruiter | null => {
  const { identity } = useGetIdentity();
  const { canAccess } = useCanAccess({ resource: "sales", action: "list" });
  return identity
    ? { id: identity.id, administrator: canAccess === true }
    : null;
};
