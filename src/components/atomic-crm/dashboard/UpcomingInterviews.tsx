import { CalendarDays } from "lucide-react";
import { useLocaleState, useTranslate } from "ra-core";
import { startOfDay } from "date-fns";
import { useMemo } from "react";
import { Link } from "react-router";

import { LoadError } from "../misc/LoadError";
import type { InterviewSummary } from "../types";
import { applicationPath, groupByLocalDay } from "./dashboardMetrics";
import { DashboardSection } from "./DashboardSection";
import { useScopedList } from "./useDashboardData";

const MAX_INTERVIEWS = 50;

/** Scheduled interviews of the vacancies in scope, by local day, soonest first */
export const UpcomingInterviews = () => {
  const translate = useTranslate();
  const [locale] = useLocaleState();
  const now = useMemo(() => new Date(), []);
  const {
    data: interviews,
    isPending,
    isLoadingError,
    refetch,
  } = useScopedList<InterviewSummary>("interviews_summary", {
    filter: {
      status: "scheduled",
      "stage_kind@neq": "declined",
      vacancy_status: "active",
      "scheduled_at@gte": startOfDay(now).toISOString(),
    },
    sort: { field: "scheduled_at", order: "ASC" },
    perPage: MAX_INTERVIEWS,
  });

  const groups = useMemo(
    () =>
      groupByLocalDay(
        interviews ?? [],
        (interview) => interview.scheduled_at,
        now,
      ),
    [interviews, now],
  );

  const time = new Intl.DateTimeFormat(locale, { timeStyle: "short" });
  const dayAndTime = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  const sections = [
    {
      key: "today",
      label: translate("crm.dashboard.interviews.today", { _: "Today" }),
      rows: groups.today,
      format: time,
    },
    {
      key: "tomorrow",
      label: translate("crm.dashboard.interviews.tomorrow", { _: "Tomorrow" }),
      rows: groups.tomorrow,
      format: time,
    },
    {
      key: "later",
      label: translate("crm.dashboard.interviews.later", { _: "Later" }),
      rows: groups.later,
      format: dayAndTime,
    },
  ].filter((section) => section.rows.length > 0);

  return (
    <DashboardSection
      icon={CalendarDays}
      title={translate("crm.dashboard.interviews.title", {
        _: "Upcoming interviews",
      })}
    >
      {isPending ? null : isLoadingError ? (
        <LoadError onRetry={() => void refetch()} />
      ) : !sections.length ? (
        <p className="text-sm text-muted-foreground">
          {translate("crm.dashboard.interviews.empty", {
            _: "No upcoming interviews",
          })}
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {sections.map((section) => (
            <div key={section.key}>
              <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-1">
                {section.label}
              </h3>
              <ul aria-label={section.label} className="flex flex-col">
                {section.rows.map((interview) => (
                  <li key={interview.id}>
                    <Link
                      to={applicationPath(
                        interview.vacancy_id,
                        interview.application_id,
                      )}
                      className="flex gap-3 rounded-md px-1 py-1 text-sm hover:bg-muted"
                    >
                      <span className="w-24 shrink-0 text-muted-foreground">
                        {section.format.format(
                          new Date(interview.scheduled_at),
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="font-medium">
                          {[interview.first_name, interview.last_name]
                            .filter(Boolean)
                            .join(" ")}
                        </span>
                        <span className="block text-muted-foreground truncate">
                          {[interview.vacancy_title, interview.unit_name]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </DashboardSection>
  );
};
