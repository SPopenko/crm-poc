import { useTranslate } from "ra-core";
import { List } from "@/components/admin/list";
import { DataTable } from "@/components/admin/data-table";

import type { JobSummary } from "../types";

/** Owned by E04 (jobs): a plain list of jobs from the jobs_summary view */
export const JobList = () => {
  const translate = useTranslate();
  return (
    <List
      resource="jobs_summary"
      sort={{ field: "opened_at", order: "DESC" }}
      perPage={25}
      title={translate("resources.jobs.name", { smart_count: 2 })}
    >
      <DataTable<JobSummary>
        rowClick={(id) => `/jobs/${id}/show`}
        bulkActionButtons={false}
      >
        <DataTable.Col source="title" label="resources.jobs.fields.title" />
        <DataTable.Col
          source="company_name"
          label="resources.jobs.fields.company_id"
        />
        <DataTable.Col
          source="job_type_name"
          label="resources.jobs.fields.job_type_id"
        />
        <DataTable.Col source="status" label="resources.jobs.fields.status" />
        <DataTable.NumberCol
          source="active_count"
          label="resources.jobs.fields.active_count"
        />
        <DataTable.Col
          source="recruiter_name"
          label="resources.jobs.fields.recruiter"
        />
        <DataTable.Col
          source="opened_at"
          label="resources.jobs.fields.opened_at"
        />
      </DataTable>
    </List>
  );
};
