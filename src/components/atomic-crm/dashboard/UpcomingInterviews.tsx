import { CalendarDays } from "lucide-react";
import { useGetList, useLocaleState, useTranslate } from "ra-core";
import { startOfDay } from "date-fns";
import { useMemo } from "react";
import { Link } from "react-router";

import type { ApplicationSummary, Interview } from "../types";
import { applicationPath, groupByLocalDay } from "./dashboardMetrics";
import { DashboardSection } from "./DashboardSection";
import { useScopedApplications } from "./useDashboardData";

const MAX_INTERVIEWS = 200;

type Row = { interview: Interview; application: ApplicationSummary };

/** Scheduled interviews of the applications in scope, by local day */
export const UpcomingInterviews = () => {
  const translate = useTranslate();
  const [locale] = useLocaleState();
  const now = useMemo(() => new Date(), []);
  const { byId, isPending: isApplicationsPending } = useScopedApplications();
  const { data: interviews, isPending } = useGetList<Interview>("interviews", {
    pagination: { page: 1, perPage: MAX_INTERVIEWS },
    sort: { field: "scheduled_at", order: "ASC" },
    filter: {
      status: "scheduled",
      "scheduled_at@gte": startOfDay(now).toISOString(),
    },
  });

  const groups = useMemo(() => {
    const rows = (interviews ?? []).flatMap<Row>((interview) => {
      const application = byId.get(String(interview.application_id));
      return application ? [{ interview, application }] : [];
    });
    return groupByLocalDay(rows, (row) => row.interview.scheduled_at, now);
  }, [interviews, byId, now]);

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
      {isPending || isApplicationsPending ? null : !sections.length ? (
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
                {section.rows.map(({ interview, application }) => (
                  <li key={interview.id}>
                    <Link
                      to={applicationPath(application.job_id, application.id)}
                      className="flex gap-3 rounded-md px-1 py-1 text-sm hover:bg-muted"
                    >
                      <span className="w-24 shrink-0 text-muted-foreground">
                        {section.format.format(
                          new Date(interview.scheduled_at),
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="font-medium">
                          {[application.first_name, application.last_name]
                            .filter(Boolean)
                            .join(" ")}
                        </span>
                        <span className="block text-muted-foreground truncate">
                          {[application.job_title, application.company_name]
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
