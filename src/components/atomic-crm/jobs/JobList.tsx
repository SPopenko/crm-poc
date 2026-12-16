import { useState } from "react";
import { Plus } from "lucide-react";
import type { TranslateFunction } from "ra-core";
import {
  useGetIdentity,
  useListContext,
  useLocaleState,
  useTranslate,
} from "ra-core";
import { AutocompleteInput } from "@/components/admin/autocomplete-input";
import { DataTable } from "@/components/admin/data-table";
import { List } from "@/components/admin/list";
import { ReferenceInput } from "@/components/admin/reference-input";
import { SelectInput } from "@/components/admin/select-input";
import { ToggleFilterButton } from "@/components/admin/toggle-filter-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { useConfigurationContext } from "../root/ConfigurationContext";
import type { JobStatus, JobSummary, Sale } from "../types";
import { JobCreateSheet } from "./JobCreateSheet";
import { JOB_STATUSES } from "./jobModel";
import { PipelineMiniBar } from "./PipelineMiniBar";

const ALL = "all";

const saleOptionText = (sale: Sale) => `${sale.first_name} ${sale.last_name}`;

const getJobFilters = (translate: TranslateFunction) => [
  <ReferenceInput
    key="company_id"
    source="company_id"
    reference="companies"
    alwaysOn
  >
    <AutocompleteInput
      label={false}
      placeholder={translate("resources.jobs.fields.company_id")}
      optionText="name"
      helperText={false}
    />
  </ReferenceInput>,
  <ReferenceInput
    key="job_type_id"
    source="job_type_id"
    reference="job_types"
    sort={{ field: "name", order: "ASC" }}
    alwaysOn
  >
    <SelectInput
      label={false}
      optionText="name"
      emptyText={translate("resources.jobs.list.any_job_type", {
        _: "Any job type",
      })}
      helperText={false}
    />
  </ReferenceInput>,
  <ReferenceInput
    key="sales_id"
    source="sales_id"
    reference="sales"
    filter={{ "disabled@neq": true }}
    sort={{ field: "last_name", order: "ASC" }}
    alwaysOn
  >
    <AutocompleteInput
      label={false}
      placeholder={translate("resources.jobs.fields.recruiter")}
      optionText={saleOptionText}
      helperText={false}
    />
  </ReferenceInput>,
];

/** Jobs list (screens.md § Jobs list): status tabs, filters, pipeline mini-bar */
export const JobList = () => {
  const translate = useTranslate();
  return (
    <List
      resource="jobs_summary"
      sort={{ field: "opened_at", order: "DESC" }}
      filterDefaultValues={{ status: "active" }}
      perPage={25}
      filters={getJobFilters(translate)}
      actions={<JobListActions />}
      title={translate("resources.jobs.name", { smart_count: 2 })}
    >
      <JobStatusTabs />
      <JobTable />
    </List>
  );
};

const JobListActions = () => {
  const translate = useTranslate();
  const { identity } = useGetIdentity();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <ToggleFilterButton
        className="w-auto"
        label={translate("resources.jobs.list.mine", { _: "Mine" })}
        value={{ sales_id: identity?.id }}
      />
      <Button onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        {translate("resources.jobs.action.new", { _: "New job" })}
      </Button>
      <JobCreateSheet open={open} onOpenChange={setOpen} />
    </div>
  );
};

/** Status tabs drive the `status` filter; "All" removes it */
const JobStatusTabs = () => {
  const translate = useTranslate();
  const { filterValues, setFilters } = useListContext();
  const current: JobStatus | typeof ALL = filterValues.status ?? ALL;
  const handleChange = (value: unknown) => {
    const { status: _status, ...rest } = filterValues;
    setFilters(value === ALL ? rest : { ...rest, status: value });
  };
  return (
    <Tabs value={current} onValueChange={handleChange} className="mb-2">
      <TabsList>
        {JOB_STATUSES.map((status) => (
          <TabsTrigger key={status} value={status}>
            {translate(`resources.jobs.statuses.${status}`, { _: status })}
          </TabsTrigger>
        ))}
        <TabsTrigger value={ALL}>
          {translate("resources.jobs.list.all", { _: "All" })}
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
};

const JobTable = () => {
  const [locale] = useLocaleState();
  const { workplaces } = useConfigurationContext();
  return (
    <DataTable<JobSummary>
      rowClick={(id) => `/jobs/${id}/show`}
      bulkActionButtons={false}
    >
      <DataTable.Col
        source="title"
        label="resources.jobs.fields.title"
        render={(job) => (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{job.title}</span>
            {job.job_type_name ? (
              <Badge variant="secondary">{job.job_type_name}</Badge>
            ) : null}
          </div>
        )}
      />
      <DataTable.Col
        source="company_name"
        label="resources.jobs.fields.company_id"
      />
      <DataTable.Col
        source="location"
        label="resources.jobs.fields.location"
        render={(job) =>
          [
            job.location,
            workplaces.find((item) => item.value === job.workplace)?.label,
          ]
            .filter(Boolean)
            .join(" · ")
        }
      />
      <DataTable.Col
        source="recruiter_name"
        label="resources.jobs.fields.recruiter"
      />
      <DataTable.Col
        label="resources.jobs.fields.pipeline_id"
        disableSort
        render={(job) => (
          <PipelineMiniBar
            pipelineId={job.pipeline_id}
            stageCounts={job.stage_counts}
          />
        )}
      />
      <DataTable.NumberCol
        source="active_count"
        label="resources.jobs.fields.active_count"
      />
      <DataTable.Col
        source="opened_at"
        label="resources.jobs.fields.opened_at"
        render={(job) =>
          job.opened_at
            ? new Date(job.opened_at).toLocaleDateString(locale)
            : null
        }
      />
    </DataTable>
  );
};
