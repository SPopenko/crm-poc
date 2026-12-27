import { useCanAccess, useGetIdentity } from "ra-core";

import { canWorkVacancy } from "../providers/commons/vacancyRules";
import type { Vacancy } from "../types";

export interface VacancyPermissions {
  isAdministrator: boolean;
  /** Nobody took the vacancy yet */
  isUnassigned: boolean;
  /** The signed-in recruiter works this vacancy */
  isMine: boolean;
  /** Moves candidates, adds candidates, closes: the working recruiter or an administrator */
  canWork: boolean;
  /** Any recruiter can take an active vacancy nobody works */
  canTake: boolean;
  canRelease: boolean;
  canEdit: boolean;
}

/**
 * What the signed-in recruiter may do on a vacancy (D8, story #52). The rules
 * mirror the RLS policies and providers/commons/vacancyRules.ts.
 */
export const useVacancyPermissions = (
  vacancy: Pick<Vacancy, "staff_id" | "status">,
): VacancyPermissions => {
  const { identity } = useGetIdentity();
  const { canAccess } = useCanAccess({ resource: "staff", action: "list" });
  const isAdministrator = canAccess === true;
  const isActive = vacancy.status === "active";
  const isUnassigned = vacancy.staff_id == null;
  const isMine =
    identity != null &&
    vacancy.staff_id != null &&
    String(vacancy.staff_id) === String(identity.id);
  const canWork =
    isActive &&
    identity != null &&
    canWorkVacancy(vacancy, {
      id: identity.id,
      administrator: isAdministrator,
    });
  return {
    isAdministrator,
    isUnassigned,
    isMine,
    canWork,
    canTake: isActive && isUnassigned && identity != null,
    canRelease: isActive && !isUnassigned && (isMine || isAdministrator),
    canEdit: isActive && (isUnassigned || canWork),
  };
};
