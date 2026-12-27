import { Briefcase } from "lucide-react";
import { useGetList, useTranslate } from "ra-core";
import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";

import { LoadError } from "../misc/LoadError";
import type { VacancySummary } from "../types";
import { stageChips } from "./dashboardMetrics";
import { DashboardSection } from "./DashboardSection";
import { usePipelineStages } from "./useDashboardData";
import { scopeFilter, useDashboardScope } from "./useDashboardScope";

const MAX_VACANCIES = 8;

/** Open vacancies, most recent first, with their candidates per stage */
export const OpenVacancies = () => {
  const translate = useTranslate();
  const { staffId, isReady } = useDashboardScope();
  const {
    data: vacancies,
    total,
    isPending,
    isLoadingError,
    refetch,
  } = useGetList<VacancySummary>(
    "vacancies_summary",
    {
      pagination: { page: 1, perPage: MAX_VACANCIES },
      sort: { field: "opened_at", order: "DESC" },
      filter: { status: "active", ...scopeFilter("staff_id", staffId) },
    },
    { enabled: isReady },
  );
  const { data: stages = [] } = usePipelineStages();

  return (
    <DashboardSection
      icon={Briefcase}
      title={translate("crm.dashboard.open_vacancies.title", {
        _: "Open vacancies",
      })}
      className="p-0 gap-0"
      action={
        <Link to="/vacancies" className="text-sm text-primary hover:underline">
          {translate("crm.dashboard.view_all", { _: "View all" })}
          {total != null ? ` (${total})` : ""}
        </Link>
      }
    >
      {isPending ? null : isLoadingError ? (
        <LoadError className="p-4" onRetry={() => void refetch()} />
      ) : !vacancies?.length ? (
        <p className="p-4 text-sm text-muted-foreground">
          {translate("crm.dashboard.open_vacancies.empty", {
            _: "No open vacancies",
          })}
        </p>
      ) : (
        <ul className="divide-y">
          {vacancies.map((vacancy) => (
            <li key={vacancy.id}>
              <Link
                to={`/vacancies/${vacancy.id}/show`}
                className="flex flex-col gap-2 px-4 py-3 hover:bg-muted first:rounded-t-xl last:rounded-b-xl"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium">
                    {vacancy.title}
                    {vacancy.unit_name ? (
                      <span className="text-muted-foreground font-normal">
                        {" "}
                        · {vacancy.unit_name}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {translate("crm.dashboard.open_vacancies.active", {
                      _: "%{count} active",
                      count: vacancy.active_count,
                    })}
                    {" · "}
                    {translate("crm.dashboard.open_vacancies.days_open", {
                      _: "%{smart_count} day open |||| %{smart_count} days open",
                      smart_count: vacancy.days_open,
                    })}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {stageChips(
                    vacancy.stage_counts ?? {},
                    vacancy.pipeline_id,
                    stages,
                  ).map(({ stage, count }) => (
                    <Badge key={stage.id} variant="secondary">
                      {count} {stage.name}
                    </Badge>
                  ))}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </DashboardSection>
  );
};
