import { ThumbsUp } from "lucide-react";
import { useGetList, useLocaleState, useTranslate } from "ra-core";
import { useMemo } from "react";
import { Link } from "react-router";

import { LoadError } from "../misc/LoadError";
import type { ApplicationSummary, RecommendationLetter } from "../types";

import { applicationPath, recommendationWindowStart } from "./dashboardMetrics";
import { DashboardSection } from "./DashboardSection";
import { useScopedList } from "./useDashboardData";

/** The footer counts them all; "View all" leads to the rest */
const MAX_SHOWN = 50;
const MAX_LETTERS = 1000;

/** Candidates recommended in the last 90 days, newest first (no money anywhere) */
export const RecentRecommendations = () => {
  const translate = useTranslate();
  const [locale] = useLocaleState();
  const range = useMemo(() => {
    const now = new Date();
    return {
      from: recommendationWindowStart(now).toISOString(),
      to: now.toISOString(),
    };
  }, []);
  const {
    data: recommendations,
    total,
    isPending,
    isLoadingError,
    refetch,
  } = useScopedList<ApplicationSummary>("applications_summary", {
    filter: {
      stage_kind: "recommended",
      "stage_entered_at@gte": range.from,
      "stage_entered_at@lte": range.to,
    },
    sort: { field: "stage_entered_at", order: "DESC" },
    perPage: MAX_SHOWN,
  });
  const ids = (recommendations ?? []).map((application) => application.id);
  const { data: letters } = useGetList<RecommendationLetter>(
    "recommendation_letters",
    {
      // an application may have several letters
      pagination: { page: 1, perPage: MAX_LETTERS },
      sort: { field: "issued_at", order: "DESC" },
      filter: { "application_id@in": `(${ids.join(",")})` },
    },
    { enabled: ids.length > 0 },
  );
  const lettered = useMemo(
    () =>
      new Set((letters ?? []).map((letter) => String(letter.application_id))),
    [letters],
  );
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });

  return (
    <DashboardSection
      icon={ThumbsUp}
      title={translate("crm.dashboard.recommendations.title", {
        _: "Recent recommendations (last 90 days)",
      })}
      className="p-0 gap-0"
      action={
        <Link
          to="/submissions"
          className="text-sm text-primary hover:underline"
        >
          {translate("crm.dashboard.view_all", { _: "View all" })}
        </Link>
      }
    >
      {isPending ? null : isLoadingError ? (
        <LoadError className="p-4" onRetry={() => void refetch()} />
      ) : !recommendations?.length ? (
        <p className="p-4 text-sm text-muted-foreground">
          {translate("crm.dashboard.recommendations.empty", {
            _: "No recommendations in the last 90 days",
          })}
        </p>
      ) : (
        <ul className="divide-y">
          {recommendations.map((application) => (
            <li key={application.id}>
              <Link
                to={applicationPath(application.vacancy_id, application.id)}
                className="flex items-center justify-between gap-4 px-4 py-2 hover:bg-muted first:rounded-t-xl"
              >
                <div className="min-w-0">
                  <div className="font-medium truncate">
                    {[application.first_name, application.last_name]
                      .filter(Boolean)
                      .join(" ")}
                  </div>
                  <div className="text-sm text-muted-foreground truncate">
                    {[application.vacancy_title, application.unit_name]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </div>
                <div className="text-sm text-muted-foreground shrink-0 text-right">
                  {lettered.has(String(application.id)) ? (
                    <span className="mr-2 text-green-700 dark:text-green-400">
                      {translate(
                        "crm.dashboard.recommendations.letter_issued",
                        {
                          _: "letter issued",
                        },
                      )}
                    </span>
                  ) : null}
                  {date.format(new Date(application.stage_entered_at))}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {recommendations?.length ? (
        <div
          className="flex justify-between border-t px-4 py-3 font-semibold"
          data-testid="recommendations-total"
        >
          <span>
            {translate("crm.dashboard.recommendations.total", {
              _: "Recommended in 90 days",
            })}
          </span>
          <span>{total}</span>
        </div>
      ) : null}
    </DashboardSection>
  );
};
