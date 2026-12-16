import { Briefcase } from "lucide-react";
import { useGetList, useTranslate } from "ra-core";
import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";

import type { JobSummary } from "../types";
import { stageChips } from "./dashboardMetrics";
import { DashboardSection } from "./DashboardSection";
import { usePipelineStages } from "./useDashboardData";
import { scopeFilter, useDashboardScope } from "./useDashboardScope";

const MAX_JOBS = 8;

/** Open vacancies, most recent first, with their candidates per stage */
export const OpenJobs = () => {
  const translate = useTranslate();
  const { salesId, isReady } = useDashboardScope();
  const {
    data: jobs,
    total,
    isPending,
  } = useGetList<JobSummary>(
    "jobs_summary",
    {
      pagination: { page: 1, perPage: MAX_JOBS },
      sort: { field: "opened_at", order: "DESC" },
      filter: { status: "active", ...scopeFilter("sales_id", salesId) },
    },
    { enabled: isReady },
  );
  const { data: stages = [] } = usePipelineStages();

  return (
    <DashboardSection
      icon={Briefcase}
      title={translate("crm.dashboard.open_jobs.title", {
        _: "Open vacancies",
      })}
      className="p-0 gap-0"
      action={
        <Link to="/jobs" className="text-sm text-primary hover:underline">
          {translate("crm.dashboard.view_all", { _: "View all" })}
          {total != null ? ` (${total})` : ""}
        </Link>
      }
    >
      {isPending ? null : !jobs?.length ? (
        <p className="p-4 text-sm text-muted-foreground">
          {translate("crm.dashboard.open_jobs.empty", {
            _: "No open vacancies",
          })}
        </p>
      ) : (
        <ul className="divide-y">
          {jobs.map((job) => (
            <li key={job.id}>
              <Link
                to={`/jobs/${job.id}/show`}
                className="flex flex-col gap-2 px-4 py-3 hover:bg-muted first:rounded-t-xl last:rounded-b-xl"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium">
                    {job.title}
                    {job.company_name ? (
                      <span className="text-muted-foreground font-normal">
                        {" "}
                        · {job.company_name}
                      </span>
                    ) : null}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {translate("crm.dashboard.open_jobs.active", {
                      _: "%{count} active",
                      count: job.active_count,
                    })}
                    {" · "}
                    {translate("crm.dashboard.open_jobs.days_open", {
                      _: "%{smart_count} day open |||| %{smart_count} days open",
                      smart_count: job.days_open,
                    })}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {stageChips(
                    job.stage_counts ?? {},
                    job.pipeline_id,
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
