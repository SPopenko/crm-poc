import { useRecordContext, useTranslate } from "ra-core";
import { Plus } from "lucide-react";
import { Link } from "react-router";
import { DataTable } from "@/components/admin/data-table";
import { ReferenceManyField } from "@/components/admin/reference-many-field";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { Company, JobSummary } from "../types";

/** One grey segment per pipeline stage, as wide as its candidate count */
const PipelineMiniBar = ({ job }: { job: JobSummary }) => {
  const counts = Object.entries(job.stage_counts ?? {}).filter(
    ([, count]) => count > 0,
  );
  const total = counts.reduce((sum, [, count]) => sum + count, 0);
  if (!total) return <span className="text-muted-foreground">—</span>;
  return (
    <div
      className="flex h-2 w-32 overflow-hidden rounded-full bg-muted"
      title={`${total}`}
    >
      {counts.map(([stageId, count], index) => (
        <div
          key={stageId}
          className={cn(
            "h-full",
            index % 2 ? "bg-primary/40" : "bg-primary/70",
          )}
          style={{ width: `${(count / total) * 100}%` }}
        />
      ))}
    </div>
  );
};

export const NewJobButton = () => {
  const translate = useTranslate();
  const company = useRecordContext<Company>();
  if (!company) return null;
  return (
    <Link
      to="/jobs/create"
      state={{ record: { company_id: company.id } }}
      className={cn(
        buttonVariants({ variant: "outline", size: "sm" }),
        "flex items-center gap-2",
      )}
    >
      <Plus className="h-4 w-4" />
      {translate("resources.companies.action.new_job", { _: "New job" })}
    </Link>
  );
};

/** The client's jobs with status and a pipeline mini-bar */
export const CompanyJobsTab = () => {
  const translate = useTranslate();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-end">
        <NewJobButton />
      </div>
      <ReferenceManyField
        reference="jobs_summary"
        target="company_id"
        sort={{ field: "opened_at", order: "DESC" }}
        perPage={100}
        empty={
          <p className="text-sm text-muted-foreground py-4">
            {translate("resources.companies.empty_jobs", {
              _: "No jobs for this client yet.",
            })}
          </p>
        }
      >
        <DataTable<JobSummary>
          rowClick={(id) => `/jobs/${id}/show`}
          bulkActionButtons={false}
        >
          <DataTable.Col source="title" label="resources.jobs.fields.title" />
          <DataTable.Col<JobSummary>
            source="status"
            label="resources.jobs.fields.status"
            render={(job) =>
              translate(`resources.jobs.statuses.${job.status}`, {
                _: job.status,
              })
            }
          />
          <DataTable.Col<JobSummary>
            label={translate("resources.companies.fields.pipeline", {
              _: "Pipeline",
            })}
            render={(job) => <PipelineMiniBar job={job} />}
          />
          <DataTable.NumberCol
            source="active_count"
            label="resources.jobs.fields.active_count"
          />
          <DataTable.NumberCol
            source="placed_count"
            label={translate("resources.companies.fields.placed_count", {
              _: "Placed",
            })}
          />
          <DataTable.NumberCol
            source="days_open"
            label={translate("resources.companies.fields.days_open", {
              _: "Days open",
            })}
          />
        </DataTable>
      </ReferenceManyField>
    </div>
  );
};
