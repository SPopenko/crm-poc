import { useRecordContext, useTranslate } from "ra-core";
import { Plus } from "lucide-react";
import { Link } from "react-router";
import { DataTable } from "@/components/admin/data-table";
import { ReferenceManyField } from "@/components/admin/reference-many-field";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { Company, JobSummary } from "../types";
import { useUnitApplications } from "./useUnitApplications";
import { countFilledByVacancy } from "./unitStats";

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
      {translate("units.new_vacancy", { _: "New vacancy" })}
    </Link>
  );
};

/** The unit's vacancies: status, position code, openings filled, funnel, recruiter, decision-maker */
export const CompanyJobsTab = () => {
  const translate = useTranslate();
  const company = useRecordContext<Company>();
  const { data: applications = [] } = useUnitApplications(company?.id);
  const filled = countFilledByVacancy(applications);
  const dash = <span className="text-muted-foreground">—</span>;
  return (
    <div className="flex flex-col gap-2">
      <ReferenceManyField
        reference="jobs_summary"
        target="company_id"
        sort={{ field: "opened_at", order: "DESC" }}
        perPage={100}
        empty={
          <p className="text-sm text-muted-foreground py-4">
            {translate("units.empty_vacancies", {
              _: "No vacancies for this unit yet.",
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
            label={translate("units.fields.position_code", {
              _: "Position code",
            })}
            render={(job) => job.position_code || dash}
          />
          <DataTable.Col<JobSummary>
            label={translate("units.fields.filled", { _: "Filled" })}
            render={(job) =>
              translate("units.filled_of", {
                filled: filled.get(String(job.id)) ?? 0,
                openings: job.openings,
                _: "%{filled} of %{openings}",
              })
            }
          />
          <DataTable.NumberCol
            source="active_count"
            label={translate("units.fields.in_funnel", { _: "In funnel" })}
          />
          <DataTable.Col<JobSummary>
            label={translate("resources.companies.fields.recruiter", {
              _: "Recruiter",
            })}
            render={(job) => job.recruiter_name || dash}
          />
          <DataTable.Col<JobSummary>
            label={translate("units.fields.decision_maker", {
              _: "Decision-maker",
            })}
            render={(job) => job.decision_maker_name || dash}
          />
        </DataTable>
      </ReferenceManyField>
    </div>
  );
};
