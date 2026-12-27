import { Activity } from "lucide-react";
import { useTranslate } from "ra-core";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/utils";

import type {
  ApplicationSummary,
  InterviewSummary,
  RecommendationLetter,
} from "../types";
import { LoadError } from "../misc/LoadError";
import {
  ACTIVE_STAGE_KINDS_FILTER,
  applicationPath,
  STUCK_DAYS,
  weekRange,
} from "./dashboardMetrics";
import { DashboardSection } from "./DashboardSection";
import { useScopedList } from "./useDashboardData";

const MAX_STUCK_SHOWN = 50;

const Kpi = ({
  label,
  value,
  onClick,
  isPressed,
  isWarning,
}: {
  label: string;
  /** Undefined when the figure could not be loaded */
  value: number | undefined;
  onClick?: () => void;
  isPressed?: boolean;
  isWarning?: boolean;
}) => {
  const content = (
    <>
      <span
        className={cn(
          "text-2xl font-semibold",
          isWarning && !!value && "text-orange-600",
        )}
      >
        {value ?? "—"}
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

/** KPI row over the vacancies in scope; "stuck over 7 days" lists the stalled cards */
export const PipelineHealth = () => {
  const translate = useTranslate();
  const week = useMemo(() => {
    const now = new Date();
    const { start, end } = weekRange(now);
    return {
      from: start.toISOString(),
      now: now.toISOString(),
      to: end.toISOString(),
    };
  }, []);
  const active = useScopedList<ApplicationSummary>("applications_summary", {
    filter: {
      "stage_kind@in": ACTIVE_STAGE_KINDS_FILTER,
      vacancy_status: "active",
    },
  });
  const submissions = useScopedList<ApplicationSummary>(
    "applications_summary",
    { filter: { "submitted_at@gte": week.from, "submitted_at@lte": week.to } },
  );
  // Past interviews count whatever became of the candidate, logged or not; those
  // still to come only while their application and vacancy are open
  const past = useScopedList<InterviewSummary>("interviews_summary", {
    filter: {
      "status@neq": "cancelled",
      "scheduled_at@gte": week.from,
      "scheduled_at@lte": week.now,
    },
  });
  const coming = useScopedList<InterviewSummary>("interviews_summary", {
    filter: {
      "status@neq": "cancelled",
      "stage_kind@neq": "declined",
      vacancy_status: "active",
      "scheduled_at@gt": week.now,
      "scheduled_at@lte": week.to,
    },
  });
  const letters = useScopedList<RecommendationLetter>(
    "recommendation_letters_summary",
    { filter: { "issued_at@gte": week.from, "issued_at@lte": week.to } },
  );
  const stuck = useScopedList<ApplicationSummary>("applications_summary", {
    filter: {
      "stage_kind@in": ACTIVE_STAGE_KINDS_FILTER,
      vacancy_status: "active",
      "days_in_stage@gt": STUCK_DAYS,
    },
    sort: { field: "stage_entered_at", order: "ASC" },
    perPage: MAX_STUCK_SHOWN,
  });
  const [isShowingStuck, setIsShowingStuck] = useState(false);
  const hiddenStuck = (stuck.total ?? 0) - (stuck.data?.length ?? 0);
  const queries = [active, submissions, past, coming, letters, stuck];
  // a retry keeps the block on screen, with its other figures
  const isPending = queries.some(
    (query) => query.isPending && !query.errorUpdateCount,
  );
  const failed = queries.filter((query) => query.isLoadingError);
  const interviews =
    past.total == null || coming.total == null
      ? undefined
      : past.total + coming.total;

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
              value={active.total}
            />
            <Kpi
              label={translate("crm.dashboard.health.submissions", {
                _: "Submissions this week",
              })}
              value={submissions.total}
            />
            <Kpi
              label={translate("crm.dashboard.health.interviews", {
                _: "Interviews this week",
              })}
              value={interviews}
            />
            <Kpi
              label={translate("crm.dashboard.health.letters", {
                _: "Letters issued this week",
              })}
              value={letters.total}
            />
            <Kpi
              label={translate("crm.dashboard.health.stuck", {
                _: "Stuck over 7 days",
              })}
              value={stuck.total}
              isWarning
              isPressed={isShowingStuck}
              onClick={() => setIsShowingStuck((value) => !value)}
            />
          </div>
          {failed.length ? (
            <LoadError
              className="mt-2"
              onRetry={() => failed.forEach((query) => void query.refetch())}
            />
          ) : null}
          {isShowingStuck && stuck.data ? (
            stuck.data.length ? (
              <ul
                className="mt-2 divide-y border-t"
                aria-label={translate("crm.dashboard.health.stuck", {
                  _: "Stuck over 7 days",
                })}
              >
                {stuck.data.map((application) => (
                  <li key={application.id}>
                    <Link
                      to={applicationPath(
                        application.vacancy_id,
                        application.id,
                      )}
                      className="flex justify-between gap-2 py-2 text-sm hover:underline"
                    >
                      <span>
                        {[application.first_name, application.last_name]
                          .filter(Boolean)
                          .join(" ")}{" "}
                        <span className="text-muted-foreground">
                          · {application.vacancy_title} ·{" "}
                          {application.stage_name}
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
                {hiddenStuck > 0 ? (
                  <li className="py-2 text-sm text-muted-foreground">
                    {translate("crm.dashboard.health.more", {
                      _: "and %{smart_count} more |||| and %{smart_count} more",
                      smart_count: hiddenStuck,
                    })}
                  </li>
                ) : null}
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
