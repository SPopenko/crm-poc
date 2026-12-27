import { useCanAccess, useGetIdentity, useGetList } from "ra-core";
import { ToggleFilterButton } from "@/components/admin/toggle-filter-button";

import type { StaffMember } from "../types";

const MAX_DISPLAYED_STAFF = 10;

const staffMemberOptionRenderer = (choice: StaffMember) =>
  `${choice.first_name} ${choice.last_name}`;

export const AccountManagerFilter = ({
  className,
  size,
}: {
  className?: string;
  size?: "default" | "sm" | "lg" | "icon" | null;
}) => {
  const { identity } = useGetIdentity();
  const { canAccess } = useCanAccess({ resource: "staff", action: "list" });
  const { data: staff } = useGetList<StaffMember>(
    "staff",
    {
      pagination: { page: 1, perPage: MAX_DISPLAYED_STAFF },
      sort: { field: "last_name", order: "ASC" },
      filter: { "disabled@neq": true, "id@neq": identity?.id },
    },
    { enabled: canAccess === true && identity?.id != null },
  );

  if (!canAccess || !staff?.length) return null;

  return (
    <>
      {staff.map((staffMember) => (
        <ToggleFilterButton
          key={staffMember.id}
          className={className}
          label={
            <span className="min-w-0 truncate">
              {staffMemberOptionRenderer(staffMember)}
            </span>
          }
          size={size}
          value={{ staff_id: staffMember.id }}
        />
      ))}
    </>
  );
};
