import { Trophy } from "lucide-react";
import { useGetList, useLocaleState, useTranslate } from "ra-core";
import { useMemo } from "react";
import { Link } from "react-router";

import { useConfigurationContext } from "../root/ConfigurationContext";
import type { PlacementSummary } from "../types";
import {
  applicationPath,
  placementWindowStart,
  placementsInWindow,
  totalFees,
} from "./dashboardMetrics";
import { DashboardSection } from "./DashboardSection";
import { scopeFilter, useDashboardScope } from "./useDashboardScope";

const MAX_PLACEMENTS = 1000;

/** Placements of the last 90 days with their fee, and the total */
export const RecentPlacements = () => {
  const translate = useTranslate();
  const [locale] = useLocaleState();
  const { currency } = useConfigurationContext();
  const { salesId, isReady } = useDashboardScope();
  const now = useMemo(() => new Date(), []);
  const { data, isPending } = useGetList<PlacementSummary>(
    "placements_summary",
    {
      pagination: { page: 1, perPage: MAX_PLACEMENTS },
      sort: { field: "placed_at", order: "DESC" },
      filter: {
        "placed_at@gte": placementWindowStart(now).toISOString(),
        ...scopeFilter("sales_id", salesId),
      },
    },
    { enabled: isReady },
  );
  const placements = useMemo(
    () => placementsInWindow(data ?? [], now),
    [data, now],
  );
  const money = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currency || "USD",
    maximumFractionDigits: 0,
  });
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });

  return (
    <DashboardSection
      icon={Trophy}
      title={translate("crm.dashboard.placements.title", {
        _: "Recent placements (last 90 days)",
      })}
      className="p-0 gap-0"
      action={
        <Link to="/placements" className="text-sm text-primary hover:underline">
          {translate("crm.dashboard.view_all", { _: "View all" })}
        </Link>
      }
    >
      {isPending ? null : !placements.length ? (
        <p className="p-4 text-sm text-muted-foreground">
          {translate("crm.dashboard.placements.empty", {
            _: "No placements in the last 90 days",
          })}
        </p>
      ) : (
        <ul className="divide-y">
          {placements.map((placement) => (
            <li key={placement.id}>
              <Link
                to={applicationPath(placement.job_id, placement.application_id)}
                className="flex items-center justify-between gap-4 px-4 py-2 hover:bg-muted first:rounded-t-xl"
              >
                <div className="min-w-0">
                  <div className="font-medium truncate">
                    {[placement.first_name, placement.last_name]
                      .filter(Boolean)
                      .join(" ")}
                  </div>
                  <div className="text-sm text-muted-foreground truncate">
                    {[placement.job_title, placement.company_name]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-medium">
                    {money.format(Number(placement.fee_amount) || 0)}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {date.format(new Date(placement.placed_at))}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {placements.length ? (
        <div
          className="flex justify-between border-t px-4 py-3 font-semibold"
          data-testid="placements-total"
        >
          <span>
            {translate("crm.dashboard.placements.total", {
              _: "Total fees, %{smart_count} placement |||| Total fees, %{smart_count} placements",
              smart_count: placements.length,
            })}
          </span>
          <span>{money.format(totalFees(placements))}</span>
        </div>
      ) : null}
    </DashboardSection>
  );
};
