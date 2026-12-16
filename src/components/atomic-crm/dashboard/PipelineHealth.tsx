import { Activity } from "lucide-react";
import { useGetList, useTranslate } from "ra-core";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/utils";

import type { Interview, RecommendationLetter } from "../types";
import {
  applicationPath,
  computePipelineHealth,
  interviewsInScope,
} from "./dashboardMetrics";
import { DashboardSection } from "./DashboardSection";
import { useScopedApplications } from "./useDashboardData";
import { startOfWeek } from "date-fns";

const MAX_INTERVIEWS = 1000;

const Kpi = ({
  label,
  value,
  onClick,
  isPressed,
  isWarning,
}: {
  label: string;
  value: number;
  onClick?: () => void;
  isPressed?: boolean;
  isWarning?: boolean;
}) => {
  const content = (
    <>
      <span
        className={cn(
          "text-2xl font-semibold",
          isWarning && value > 0 && "text-orange-600",
        )}
      >
        {value}
      </span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </>
  );
  const className = "flex flex-col items-start rounded-lg p-2 text-left";
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isPressed}
      className={cn(className, "hover:bg-muted", isPressed && "bg-muted")}
    >
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
};

/** KPI row over the applications in scope; "stuck over 7 days" lists the stalled cards */
export const PipelineHealth = () => {
  const translate = useTranslate();
  const now = useMemo(() => new Date(), []);
  const { data: applications, byId, isPending } = useScopedApplications();
  const { data: interviews } = useGetList<Interview>("interviews", {
    pagination: { page: 1, perPage: MAX_INTERVIEWS },
    sort: { field: "scheduled_at", order: "ASC" },
    filter: {
      "scheduled_at@gte": startOfWeek(now, { weekStartsOn: 1 }).toISOString(),
    },
  });
  const { data: letters } = useGetList<RecommendationLetter>(
    "recommendation_letters",
    {
      pagination: { page: 1, perPage: MAX_INTERVIEWS },
      sort: { field: "issued_at", order: "DESC" },
      filter: {
        "issued_at@gte": startOfWeek(now, { weekStartsOn: 1 }).toISOString(),
      },
    },
  );
  const [isShowingStuck, setIsShowingStuck] = useState(false);

  const health = useMemo(
    () =>
      computePipelineHealth({
        applications: applications ?? [],
        interviews: interviewsInScope(interviews ?? [], new Set(byId.keys())),
        letterDates: interviewsInScope(letters ?? [], new Set(byId.keys())).map(
          (letter) => letter.issued_at,
        ),
        now,
      }),
    [applications, interviews, letters, byId, now],
  );

  return (
    <DashboardSection
      icon={Activity}
      title={translate("crm.dashboard.health.title", { _: "Pipeline health" })}
    >
      {isPending ? null : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <Kpi
              label={translate("crm.dashboard.health.active", {
                _: "Active applications",
              })}
              value={health.activeCount}
            />
            <Kpi
              label={translate("crm.dashboard.health.submissions", {
                _: "Submissions this week",
              })}
              value={health.submissionsThisWeek}
            />
            <Kpi
              label={translate("crm.dashboard.health.interviews", {
                _: "Interviews this week",
              })}
              value={health.interviewsThisWeek}
            />
            <Kpi
              label={translate("crm.dashboard.health.letters", {
                _: "Letters issued this week",
              })}
              value={health.lettersThisWeek}
            />
            <Kpi
              label={translate("crm.dashboard.health.stuck", {
                _: "Stuck over 7 days",
              })}
              value={health.stuck.length}
              isWarning
              isPressed={isShowingStuck}
              onClick={() => setIsShowingStuck((value) => !value)}
            />
          </div>
          {isShowingStuck ? (
            health.stuck.length ? (
              <ul
                className="mt-2 divide-y border-t"
                aria-label={translate("crm.dashboard.health.stuck", {
                  _: "Stuck over 7 days",
                })}
              >
                {health.stuck.map((application) => (
                  <li key={application.id}>
                    <Link
                      to={applicationPath(application.job_id, application.id)}
                      className="flex justify-between gap-2 py-2 text-sm hover:underline"
                    >
                      <span>
                        {[application.first_name, application.last_name]
                          .filter(Boolean)
                          .join(" ")}{" "}
                        <span className="text-muted-foreground">
                          · {application.job_title} · {application.stage_name}
                        </span>
                      </span>
                      <span className="text-orange-600">
                        {translate("crm.dashboard.health.days", {
                          _: "%{count}d",
                          count: application.days_in_stage,
                        })}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                {translate("crm.dashboard.health.no_stuck", {
                  _: "No card is stuck for more than 7 days",
                })}
              </p>
            )
          ) : null}
        </>
      )}
    </DashboardSection>
  );
};
