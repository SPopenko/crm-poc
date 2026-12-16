import { ThumbsUp } from "lucide-react";
import { useLocaleState, useTranslate } from "ra-core";
import { useMemo } from "react";
import { Link } from "react-router";

import { applicationPath, recommendationsInWindow } from "./dashboardMetrics";
import { DashboardSection } from "./DashboardSection";
import { useScopedApplications } from "./useDashboardData";

/** Candidates recommended in the last 90 days, newest first (no money anywhere) */
export const RecentRecommendations = () => {
  const translate = useTranslate();
  const [locale] = useLocaleState();
  const now = useMemo(() => new Date(), []);
  const { data, isPending } = useScopedApplications();
  const recommendations = useMemo(
    () => recommendationsInWindow(data ?? [], now),
    [data, now],
  );
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });

  return (
    <DashboardSection
      icon={ThumbsUp}
      title={translate("crm.dashboard.recommendations.title", {
        _: "Recent recommendations (last 90 days)",
      })}
      className="p-0 gap-0"
    >
      {isPending ? null : !recommendations.length ? (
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
                to={applicationPath(application.job_id, application.id)}
                className="flex items-center justify-between gap-4 px-4 py-2 hover:bg-muted first:rounded-t-xl"
              >
                <div className="min-w-0">
                  <div className="font-medium truncate">
                    {[application.first_name, application.last_name]
                      .filter(Boolean)
                      .join(" ")}
                  </div>
                  <div className="text-sm text-muted-foreground truncate">
                    {[application.job_title, application.company_name]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </div>
                <div className="text-sm text-muted-foreground shrink-0">
                  {date.format(new Date(application.stage_entered_at))}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {recommendations.length ? (
        <div
          className="flex justify-between border-t px-4 py-3 font-semibold"
          data-testid="recommendations-total"
        >
          <span>
            {translate("crm.dashboard.recommendations.total", {
              _: "Recommended in 90 days",
            })}
          </span>
          <span>{recommendations.length}</span>
        </div>
      ) : null}
    </DashboardSection>
  );
};
