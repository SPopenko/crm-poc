import { useGetIdentity, useTranslate } from "ra-core";
import { Link } from "react-router";

import { ReferenceField } from "@/components/admin/reference-field";
import { Avatar } from "../candidates/Avatar";
import { RelativeDate } from "../misc/RelativeDate";
import type { ActivityCandidateCreated } from "../types";
import { useActivityLogContext } from "./ActivityLogContext";
import { useGetStaffName } from "../staff/useGetStaffName";

type ActivityLogCandidateCreatedProps = {
  activity: ActivityCandidateCreated;
};

export function ActivityLogCandidateCreated({
  activity,
}: ActivityLogCandidateCreatedProps) {
  const context = useActivityLogContext();
  const translate = useTranslate();
  const { candidate } = activity;
  const { identity, isPending } = useGetIdentity();
  const isCurrentUser = !isPending && identity?.id === activity.staff_id;
  const staffName = useGetStaffName(activity.staff_id, {
    enabled: !isCurrentUser,
  });
  return (
    <div className="p-0">
      <div className="flex flex-row gap-2 items-start w-full">
        <Avatar width={20} height={20} record={candidate} />
        <span className="text-muted-foreground text-sm flex-grow">
          {translate(
            isCurrentUser
              ? "crm.activity.you_added_candidate"
              : "crm.activity.added_candidate",
            { name: staffName },
          )}{" "}
          <Link to={`/candidates/${candidate.id}/show`}>
            {candidate.first_name} {candidate.last_name}
          </Link>
          {context !== "unit" && (
            <>
              {activity.unit_id != null && (
                <>
                  {" "}
                  {translate("crm.activity.to")}{" "}
                  <ReferenceField
                    source="unit_id"
                    reference="units"
                    record={activity}
                    link="show"
                  />
                </>
              )}{" "}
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
