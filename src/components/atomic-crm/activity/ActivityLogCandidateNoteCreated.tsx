import { useGetIdentity, useRecordContext, useTranslate } from "ra-core";

import { ReferenceField } from "@/components/admin/reference-field";
import { TextField } from "@/components/admin/text-field";
import { useIsMobile } from "@/hooks/use-mobile";
import { Avatar } from "../candidates/Avatar";
import { RelativeDate } from "../misc/RelativeDate";
import { useGetStaffName } from "../staff/useGetStaffName";
import type { ActivityCandidateNoteCreated, Candidate } from "../types";
import { useActivityLogContext } from "./ActivityLogContext";
import { ActivityLogNote } from "./ActivityLogNote";

type ActivityLogCandidateNoteCreatedProps = {
  activity: ActivityCandidateNoteCreated;
};

function CandidateAvatar() {
  const record = useRecordContext<Candidate>();
  return <Avatar width={20} height={20} record={record} />;
}

export function ActivityLogCandidateNoteCreated({
  activity,
}: ActivityLogCandidateNoteCreatedProps) {
  const context = useActivityLogContext();
  const isMobile = useIsMobile();
  const translate = useTranslate();
  const { identity } = useGetIdentity();
  const { candidateNote } = activity;
  const isCurrentUser = activity.staff_id === identity?.id;
  const staffName = useGetStaffName(activity.staff_id, {
    enabled: !isCurrentUser,
  });
  const link = isMobile
    ? `/candidates/${candidateNote.candidate_id}/notes/${candidateNote.id}`
    : `/candidates/${candidateNote.candidate_id}/show`;
  return (
    <ActivityLogNote
      header={
        <div className="flex items-start gap-2 w-full">
          <ReferenceField
            source="candidate_id"
            reference="candidates"
            record={activity.candidateNote}
          >
            <CandidateAvatar />
          </ReferenceField>

          <span className="text-muted-foreground text-sm flex-grow">
            {translate(
              isCurrentUser
                ? "crm.activity.you_added_note"
                : "crm.activity.added_note",
              { name: staffName },
            )}{" "}
            <ReferenceField
              source="candidate_id"
              reference="candidates"
              record={activity.candidateNote}
            >
              <TextField source="first_name" /> <TextField source="last_name" />
            </ReferenceField>
            {context !== "unit" && (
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
      }
      text={candidateNote.text}
      link={link}
    />
  );
}
