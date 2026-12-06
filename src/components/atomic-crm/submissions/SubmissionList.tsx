import jsonExport from "jsonexport/dist";
import {
  downloadCSV,
  useGetIdentity,
  useGetList,
  useListContext,
  useTranslate,
  type Exporter,
} from "ra-core";
import { ExportButton } from "@/components/admin/export-button";
import { List } from "@/components/admin/list";
import { ReferenceInput } from "@/components/admin/reference-input";
import { SelectInput } from "@/components/admin/select-input";
import { ToggleFilterButton } from "@/components/admin/toggle-filter-button";

import { TopToolbar } from "../layout/TopToolbar";
import { STAGE_KINDS, STAGE_KIND_DEFINITIONS } from "../pipelines/stageKinds";
import type { Sale, Submission } from "../types";
import {
  getPeriodStart,
  summarizeSubmissions,
  toSubmissionCsvRows,
  type SubmissionPeriod,
} from "./submissionModel";
import { SubmissionsTable } from "./SubmissionsTable";

const PERIODS: { period: SubmissionPeriod; label: string; _: string }[] = [
  {
    period: "week",
    label: "resources.submissions.periods.week",
    _: "This week",
  },
  {
    period: "month",
    label: "resources.submissions.periods.month",
    _: "This month",
  },
  {
    period: "90days",
    label: "resources.submissions.periods.90days",
    _: "Last 90 days",
  },
];

/** Large enough to summarize every submission matching the filters */
const SUMMARY_MAX_ROWS = 10000;

const saleName = (sale: Sale) => `${sale.first_name} ${sale.last_name}`;

const useSubmissionFilters = () => {
  const translate = useTranslate();
  return [
    <SelectInput
      key="period"
      source="submitted_at@gte"
      label={translate("resources.submissions.filters.period", {
        _: "Period",
      })}
      emptyText={translate("resources.submissions.periods.all", { _: "All" })}
      choices={PERIODS.map(({ period, label, _ }) => ({
        id: getPeriodStart(period),
        name: translate(label, { _ }),
      }))}
      alwaysOn
    />,
    <ReferenceInput
      key="company"
      source="company_id"
      reference="companies"
      sort={{ field: "name", order: "ASC" }}
      perPage={500}
      alwaysOn
    >
      <SelectInput
        label="resources.submissions.fields.company_name"
        optionText="name"
        emptyText={translate("resources.submissions.periods.all", { _: "All" })}
      />
    </ReferenceInput>,
    <ReferenceInput
      key="job"
      source="job_id"
      reference="jobs"
      sort={{ field: "title", order: "ASC" }}
      perPage={500}
      alwaysOn
    >
      <SelectInput
        label="resources.submissions.fields.job_title"
        optionText="title"
        emptyText={translate("resources.submissions.periods.all", { _: "All" })}
      />
    </ReferenceInput>,
    <ReferenceInput
      key="submitted_by"
      source="submitted_by"
      reference="sales"
      sort={{ field: "last_name", order: "ASC" }}
      alwaysOn
    >
      <SelectInput
        label="resources.submissions.fields.submitted_by"
        optionText={saleName}
        emptyText={translate("resources.submissions.periods.all", { _: "All" })}
      />
    </ReferenceInput>,
    <SelectInput
      key="stage_kind"
      source="stage_kind"
      label={translate("resources.submissions.filters.stage_kind", {
        _: "Current stage",
      })}
      emptyText={translate("resources.submissions.periods.all", { _: "All" })}
      choices={STAGE_KINDS.map((kind) => ({
        id: kind,
        name: translate(STAGE_KIND_DEFINITIONS[kind].label),
      }))}
      alwaysOn
    />,
  ];
};

const exporter: Exporter<Submission> = (records) =>
  jsonExport(toSubmissionCsvRows(records), {}, (_err: unknown, csv: string) =>
    downloadCSV(csv, "submissions"),
  );

/** Owned by E03 (submissions): every candidate submitted to a client */
export const SubmissionList = () => {
  const translate = useTranslate();
  const filters = useSubmissionFilters();
  return (
    <List
      resource="submissions"
      sort={{ field: "submitted_at", order: "DESC" }}
      perPage={25}
      title={translate("resources.submissions.name", { smart_count: 2 })}
      filters={filters}
      actions={<SubmissionListActions />}
      exporter={exporter}
    >
      <SubmissionSummaryLine />
      <SubmissionsTable />
    </List>
  );
};

const SubmissionListActions = () => {
  const translate = useTranslate();
  const { identity } = useGetIdentity();
  return (
    <TopToolbar>
      {identity ? (
        <ToggleFilterButton
          className="w-auto border h-9"
          label={translate("resources.submissions.filters.mine", {
            _: "Mine",
          })}
          value={{ submitted_by: identity.id }}
        />
      ) : null}
      <ExportButton />
    </TopToolbar>
  );
};

/** "107 submissions · 23 interviews · 6 placements (conversion 5.6%)" */
const SubmissionSummaryLine = () => {
  const translate = useTranslate();
  const { filterValues } = useListContext<Submission>();
  const { data } = useGetList<Submission>("submissions", {
    filter: filterValues,
    pagination: { page: 1, perPage: SUMMARY_MAX_ROWS },
    sort: { field: "id", order: "ASC" },
  });
  if (!data) return null;
  const summary = summarizeSubmissions(data);
  return (
    <p className="text-sm text-muted-foreground mb-2" role="status">
      {translate("resources.submissions.summary", {
        ...summary,
        _: "%{submissions} submissions · %{interviews} interviews · %{placements} placements (conversion %{conversion}%)",
      })}
    </p>
  );
};
