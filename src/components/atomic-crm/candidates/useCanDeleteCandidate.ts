import { useCanAccess } from "ra-core";

/** Deleting a candidate cascades to every application and letter: administrators only */
export const useCanDeleteCandidate = () => {
  const { canAccess } = useCanAccess({
    resource: "candidates",
    action: "delete",
  });
  return canAccess === true;
};
