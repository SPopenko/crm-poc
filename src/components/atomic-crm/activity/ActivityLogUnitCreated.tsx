import { useGetIdentity, useTranslate } from "ra-core";
import { Link } from "react-router";

import { UnitAvatar } from "../units/UnitAvatar";
import { useGetStaffName } from "../staff/useGetStaffName";
import { RelativeDate } from "../misc/RelativeDate";
import type { ActivityUnitCreated } from "../types";
import { useActivityLogContext } from "./ActivityLogContext";

type ActivityLogUnitCreatedProps = {
  activity: ActivityUnitCreated;
};

export function ActivityLogUnitCreated({
  activity,
}: ActivityLogUnitCreatedProps) {
  const context = useActivityLogContext();
  const translate = useTranslate();
  const { identity, isPending } = useGetIdentity();
  const { unit } = activity;
  const isCurrentUser = !isPending && identity?.id === activity.staff_id;
  const staffName = useGetStaffName(activity.staff_id, {
    enabled: !isCurrentUser,
  });
  return (
    <div className="p-0">
      <div className="flex flex-row gap-2 items-start w-full">
        <UnitAvatar width={20} height={20} record={unit} />

        <span className="text-muted-foreground text-sm flex-grow">
          {translate(
            isCurrentUser
              ? "crm.activity.you_added_unit"
              : "crm.activity.added_unit",
            { name: staffName },
          )}{" "}
          <Link to={`/units/${unit.id}/show`}>{unit.name}</Link>
          {context === "all" && (
            <>
              {" "}
              <RelativeDate date={activity.date} />
            </>
          )}
        </span>
        {context === "unit" && (
          <span className="text-muted-foreground text-sm">
            <RelativeDate date={activity.date} />
          </span>
        )}
      </div>
    </div>
  );
}
