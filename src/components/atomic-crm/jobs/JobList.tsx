import { downloadSafeCsv } from "@/lib/csv";
import { useState } from "react";
import { Plus } from "lucide-react";
import type { Exporter } from "ra-core";
import {
  useGetIdentity,
  useListContext,
  useLocaleState,
  useTranslate,
} from "ra-core";
import { Link } from "react-router";
import { AutocompleteInput } from "@/components/admin/autocomplete-input";
import { BulkActionsToolbar } from "@/components/admin/bulk-actions-toolbar";
import { DataTable } from "@/components/admin/data-table";
import { ExportButton } from "@/components/admin/export-button";
import { FilterForm } from "@/components/admin/filter-form";
import { List } from "@/components/admin/list";
import { ReferenceInput } from "@/components/admin/reference-input";
import { SearchInput } from "@/components/admin/search-input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

import type { JobStatus, JobSummary } from "../types";
import { VacancyBulkActions } from "./bulk/VacancyBulkActions";
import { VacancyImportButton } from "./import/VacancyImportDialog";
import { JobCreateSheet } from "./JobCreateSheet";
import { JOB_STATUSES } from "./jobModel";
import { PipelineMiniBar } from "./PipelineMiniBar";

const ALL = "all";

const getJobFilters = (translate: (key: string, o?: object) => string) => [
  <SearchInput
    key="q"
    source="q"
    alwaysOn
    className="w-96 max-w-[calc(100vw-2rem)]"
    placeholder={translate("resources.jobs.list.search", {
      _: "Search title, position code, skills",
    })}
  />,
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
];

/** Vacancies list: status tabs, search, unit filter, Mine switch, stage chips */
export const JobList = () => {
  const translate = useTranslate();
  return (
    <List
      resource="jobs_summary"
      sort={{ field: "opened_at", order: "DESC" }}
      filterDefaultValues={{ status: "active" }}
      perPage={25}
      actions={<JobListActions />}
      exporter={exporter}
      title={translate("resources.jobs.name", { smart_count: 2 })}
    >
      <JobStatusTabs />
      <div className="mb-3 flex flex-wrap items-end gap-x-4 gap-y-2">
        <FilterForm filters={getJobFilters(translate)} />
        <MineSwitch />
      </div>
      <JobTable />
    </List>
  );
};

const JobListActions = () => {
  const translate = useTranslate();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <VacancyImportButton />
      <ExportButton exporter={exporter} />
      <Button onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        {translate("resources.jobs.action.new", { _: "New vacancy" })}
      </Button>
      <JobCreateSheet open={open} onOpenChange={setOpen} />
    </div>
  );
};

/** "Mine" filters on the signed-in recruiter (sales_id) */
const MineSwitch = () => {
  const translate = useTranslate();
  const { identity } = useGetIdentity();
  const { filterValues, setFilters, displayedFilters } = useListContext();
  const isOn = identity != null && filterValues.sales_id === identity.id;
  const handleChange = (checked: boolean) => {
    const { sales_id: _salesId, ...rest } = filterValues;
    setFilters(
      checked && identity ? { ...rest, sales_id: identity.id } : rest,
      displayedFilters,
    );
  };
  return (
    <label className="flex h-9 items-center gap-2 text-sm">
      <Switch checked={isOn} onCheckedChange={handleChange} />
      {translate("resources.jobs.list.mine", { _: "Mine" })}
    </label>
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
      <TabsList className="max-w-full justify-start overflow-x-auto">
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
  const translate = useTranslate();
  return (
    <DataTable<JobSummary>
      rowClick={(id) => `/jobs/${id}/show`}
      bulkActionsToolbar={
        <BulkActionsToolbar>
          <VacancyBulkActions />
        </BulkActionsToolbar>
      }
    >
      <DataTable.Col
        source="title"
        label="resources.jobs.fields.title"
        render={(job) => <span className="font-medium">{job.title}</span>}
      />
      <DataTable.Col
        source="company_name"
        label="resources.jobs.fields.company_id"
        render={(job) => (
          <Link
            to={`/companies/${job.company_id}/show`}
            className="hover:underline"
            onClick={(event) => event.stopPropagation()}
          >
            {job.company_name}
          </Link>
        )}
      />
      <DataTable.Col
        source="recruiter_name"
        label="resources.jobs.fields.recruiter"
        render={(job) =>
          job.recruiter_name ? (
            job.recruiter_name
          ) : (
            <span className="text-orange-700 dark:text-orange-400">
              {translate("resources.jobs.list.unassigned", {
                _: "Unassigned",
              })}
            </span>
          )
        }
      />
      <DataTable.Col
        label="resources.jobs.fields.pipeline_id"
        disableSort
        render={(job) => (
          <PipelineMiniBar
            pipelineId={job.pipeline_id}
            stageCounts={job.stage_counts}
            activeLabel={translate("resources.jobs.list.active_count", {
              count: job.active_count ?? 0,
              _: "%{count} active",
            })}
          />
        )}
      />
      <DataTable.Col
        source="opened_at"
        label="resources.jobs.fields.created"
        render={(job) =>
          job.opened_at
            ? new Date(job.opened_at).toLocaleDateString(locale)
            : null
        }
      />
    </DataTable>
  );
};

const exporter: Exporter<JobSummary> = (records) => {
  const rows = records.map((job) => ({
    title: job.title,
    unit: job.company_name,
    status: job.status,
    position_code: job.position_code,
    who_can_apply: job.who_can_apply,
    openings: job.openings,
    recruiter: job.recruiter_name,
    decision_maker: job.decision_maker_name,
    public: job.is_public,
    skills: (job.skills ?? []).join(", "),
    active_candidates: job.active_count,
    created: job.opened_at,
  }));
  return downloadSafeCsv(rows, "vacancies");
};
