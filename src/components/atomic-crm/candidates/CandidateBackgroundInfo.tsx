import {
  useGetIdentity,
  useLocaleState,
  useRecordContext,
  useTranslate,
  WithRecord,
} from "ra-core";
import { TextField } from "@/components/admin/text-field";
import { formatLocalizedDate } from "../misc/RelativeDate";
import { useGetStaffName } from "../staff/useGetStaffName";
import type { Candidate } from "../types";

export const CandidateBackgroundInfo = () => {
  const record = useRecordContext<Candidate>();
  const translate = useTranslate();
  const [locale = "en"] = useLocaleState();
  const { identity } = useGetIdentity();
  const isCurrentUser = record?.staff_id === identity?.id;
  const staffName = useGetStaffName(record?.staff_id, {
    enabled: !isCurrentUser,
  });

  if (!record) return null;

  const formattedLastSeen = record.last_seen
    ? formatLocalizedDate(record.last_seen, locale)
    : "";
  const formattedFirstSeen = formatLocalizedDate(record.first_seen, locale);

  return (
    <div>
      <WithRecord<Candidate>
        render={(record) =>
          record?.background ? (
            <div className="pb-2 text-sm">
              <TextField source="background" record={record} />
            </div>
          ) : null
        }
      />
      <div className="text-muted-foreground md:py-0.5">
        <span className="text-sm">
          {translate("resources.candidates.background.added_on", {
            date: formattedFirstSeen,
          })}
        </span>{" "}
      </div>

      <div className="text-muted-foreground md:py-0.5">
        <span className="text-sm">
          {translate("resources.candidates.background.last_activity_on", {
            date: formattedLastSeen,
          })}
        </span>
      </div>

      {record.staff_id != null ? (
        <div className="inline-flex text-muted-foreground text-sm md:py-0.5">
          {translate(
            isCurrentUser
              ? "resources.candidates.background.followed_by_you"
              : "resources.candidates.background.followed_by",
            { name: staffName },
          )}
        </div>
      ) : null}
    </div>
  );
};
