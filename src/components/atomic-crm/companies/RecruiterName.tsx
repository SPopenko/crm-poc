import type { Identifier } from "ra-core";

import { useGetSalesName } from "../sales/useGetSalesName";

/** The name of a recruiter (a sales row), or nothing when unassigned */
export const RecruiterName = ({ id }: { id?: Identifier | null }) => {
  const name = useGetSalesName(id ?? undefined, { enabled: id != null });
  return id == null ? null : <>{name}</>;
};
