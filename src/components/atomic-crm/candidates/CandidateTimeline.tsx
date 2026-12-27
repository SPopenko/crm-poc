import { Fragment } from "react";
import {
  useGetList,
  useListContext,
  useRecordContext,
  useTranslate,
} from "ra-core";
import { ArrowRightLeft, CalendarClock, FileText } from "lucide-react";
import { Separator } from "@/components/ui/separator";

import { InfinitePagination } from "../misc/InfinitePagination";
import { RelativeDate } from "../misc/RelativeDate";
import { Note } from "../notes/Note";
import { NoteCreate } from "../notes/NoteCreate";
import { useGetStaffName } from "../staff/useGetStaffName";
import type {
  ApplicationStageChange,
  ApplicationSummary,
  Candidate,
  CandidateNote,
  Interview,
  RecommendationLetter,
} from "../types";
import { mergeTimeline, type TimelineEntry } from "./candidateTimeline";

/**
 * Activity timeline of the record: the composer, then notes, stage moves and
 * interviews of every application in one chronological list. Rendered inside
 * the notes InfiniteListBase.
 */
export const CandidateTimeline = () => {
  const record = useRecordContext<Candidate>();
  const {
    isPending,
    error,
    data: notes = [],
    hasNextPage,
  } = useListContext<CandidateNote>();
  const { data: applications = [] } = useGetList<ApplicationSummary>(
    "applications_summary",
    {
      filter: { candidate_id: record?.id },
      pagination: { page: 1, perPage: 100 },
      sort: { field: "stage_entered_at", order: "DESC" },
    },
    { enabled: record?.id != null },
  );
  const inFilter = `(${applications.map((application) => application.id).join(",")})`;
  const { data: changes = [] } = useGetList<ApplicationStageChange>(
    "application_stage_changes",
    {
      filter: { "application_id@in": inFilter },
      pagination: { page: 1, perPage: 200 },
      sort: { field: "changed_at", order: "DESC" },
    },
    { enabled: applications.length > 0 },
  );
  const { data: interviews = [] } = useGetList<Interview>(
    "interviews",
    {
      filter: { "application_id@in": inFilter },
      pagination: { page: 1, perPage: 200 },
      sort: { field: "scheduled_at", order: "DESC" },
    },
    { enabled: applications.length > 0 },
  );

  const { data: letters = [] } = useGetList<RecommendationLetter>(
    "recommendation_letters",
    {
      filter: { "application_id@in": inFilter },
      pagination: { page: 1, perPage: 200 },
      sort: { field: "issued_at", order: "DESC" },
    },
    { enabled: applications.length > 0 },
  );

  if (isPending || error || !record) return null;

  const entries = mergeTimeline({
    notes,
    changes,
    interviews,
    letters,
    hasMoreNotes: Boolean(hasNextPage),
  });
  const vacancyTitleOf = (
    applicationId: ApplicationStageChange["application_id"],
  ) =>
    applications.find((a) => String(a.id) === String(applicationId))
      ?.vacancy_title;
  let noteIndex = 0;

  return (
    <div className="mt-4">
      <NoteCreate reference="candidates" showStatus />
      {entries.length > 0 && (
        <div className="mt-4 space-y-4">
          {entries.map((entry, index) => (
            <Fragment key={entry.id}>
              {entry.kind === "note" ? (
                <Note
                  note={entry.note}
                  isCompact={noteIndex++ > 0}
                  showStatus
                />
              ) : (
                <TimelineEvent
                  entry={entry}
                  vacancyTitle={vacancyTitleOf(
                    entry.kind === "stage"
                      ? entry.change.application_id
                      : entry.kind === "letter"
                        ? entry.letter.application_id
                        : entry.interview.application_id,
                  )}
                />
              )}
              {index < entries.length - 1 && <Separator />}
            </Fragment>
          ))}
        </div>
      )}
      <InfinitePagination />
    </div>
  );
};

const TimelineEvent = ({
  entry,
  vacancyTitle,
}: {
  entry: Exclude<TimelineEntry, { kind: "note" }>;
  vacancyTitle?: string;
}) => {
  const translate = useTranslate();
  const staffId =
    entry.kind === "stage"
      ? entry.change.staff_id
      : entry.kind === "letter"
        ? entry.letter.issued_by
        : entry.interview.staff_id;
  const author = useGetStaffName(staffId ?? undefined, {
    enabled: staffId != null,
  });
  const Icon =
    entry.kind === "stage"
      ? ArrowRightLeft
      : entry.kind === "letter"
        ? FileText
        : CalendarClock;
  const text =
    entry.kind === "stage"
      ? translate("resources.candidates.timeline.stage_moved", {
          _: "Moved to %{stage}",
          stage: entry.change.to_stage_name,
        })
      : entry.kind === "letter"
        ? translate("crm.application_panel.timeline_letter", {
            _: "Recommendation letter %{number} issued",
            number: entry.letter.letter_number,
          })
        : translate(
            `resources.candidates.timeline.interview_${entry.interview.status}`,
            {
              _: "Interview %{status}",
              status: entry.interview.status.replace("_", " "),
            },
          );
  return (
    <div className="mb-4 flex items-center gap-4 text-sm text-muted-foreground">
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="flex-1">
        {text}
        {vacancyTitle ? ` · ${vacancyTitle}` : ""}
        {author ? ` · ${author}` : ""}
      </span>
      <RelativeDate date={entry.date} />
    </div>
  );
};
