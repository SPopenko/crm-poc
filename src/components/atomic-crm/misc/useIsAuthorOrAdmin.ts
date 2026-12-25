import { useCanAccess, useGetIdentity, type Identifier } from "ra-core";

/**
 * Who may change a note or a task: its author or an administrator, like the
 * update and delete policies of the database.
 */
export const useIsAuthorOrAdmin = (
  authorId: Identifier | null | undefined,
): boolean => {
  const { identity } = useGetIdentity();
  const { canAccess } = useCanAccess({ resource: "sales", action: "list" });
  if (canAccess === true) return true;
  return (
    authorId != null &&
    identity != null &&
    String(authorId) === String(identity.id)
  );
};
