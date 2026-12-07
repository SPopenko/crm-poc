import { useMemo } from "react";
import {
  useGetList,
  useLocaleState,
  useRecordContext,
  useTranslate,
} from "ra-core";
import { Card, CardContent } from "@/components/ui/card";

import type {
  ApplicationStageChange,
  ApplicationSummary,
  ContactNote,
  JobSummary,
} from "../types";

const MAX_ROWS = 1000;

type ActivityItem = {
  key: string;
  date: string;
  candidate: string;
  text: string;
};

/**
 * Activity tab of the job page: stage moves and notes of the job's
 * applications, newest first.
 */
export const JobActivity = () => {
  const translate = useTranslate();
  const [locale] = useLocaleState();
  const job = useRecordContext<JobSummary>();
  const { data: applications } = useGetList<ApplicationSummary>(
    "applications_summary",
    {
      filter: { job_id: job?.id },
      pagination: { page: 1, perPage: MAX_ROWS },
      sort: { field: "id", order: "ASC" },
    },
    { enabled: job != null },
  );
  const applicationIds = (applications ?? []).map((item) => item.id);
  const inFilter = `(${applicationIds.join(",")})`;
  const enabled = applicationIds.length > 0;
  const { data: changes } = useGetList<ApplicationStageChange>(
    "application_stage_changes",
    {
      filter: { "application_id@in": inFilter },
      pagination: { page: 1, perPage: MAX_ROWS },
      sort: { field: "changed_at", order: "DESC" },
    },
    { enabled },
  );
  const { data: notes } = useGetList<ContactNote>(
    "contact_notes",
    {
      filter: { "application_id@in": inFilter },
      pagination: { page: 1, perPage: MAX_ROWS },
      sort: { field: "date", order: "DESC" },
    },
    { enabled },
  );

  const items = useMemo<ActivityItem[]>(() => {
    const nameById = new Map(
      (applications ?? []).map((application) => [
        String(application.id),
        [application.first_name, application.last_name]
          .filter(Boolean)
          .join(" "),
      ]),
    );
    const moves = (changes ?? []).map((change) => ({
      key: `move-${change.id}`,
      date: change.changed_at,
      candidate: nameById.get(String(change.application_id)) ?? "",
      text: translate("resources.jobs.activity.moved", {
        stage: change.to_stage_name,
        _: "moved to %{stage}",
      }),
    }));
    const noteItems = (notes ?? []).map((note) => ({
      key: `note-${note.id}`,
      date: note.date,
      candidate: nameById.get(String(note.application_id)) ?? "",
      text: note.text,
    }));
    return [...moves, ...noteItems].sort((a, b) =>
      b.date.localeCompare(a.date),
    );
  }, [applications, changes, notes, translate]);

  if (!job) return null;
  return (
    <Card>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {translate("resources.jobs.activity.empty", {
              _: "No activity yet",
            })}
          </p>
        ) : (
          <ul className="flex flex-col gap-3 text-sm">
            {items.map((item) => (
              <li key={item.key} className="flex gap-3">
                <time
                  className="w-28 shrink-0 text-muted-foreground"
                  dateTime={item.date}
                >
                  {new Date(item.date).toLocaleDateString(locale)}
                </time>
                <span>
                  <span className="font-medium">{item.candidate}</span>{" "}
                  <span className="whitespace-pre-line">{item.text}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
};
