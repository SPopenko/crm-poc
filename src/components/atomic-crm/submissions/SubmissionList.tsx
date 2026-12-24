import { useEffect } from "react";
import jsonExport from "jsonexport/dist";
import {
  downloadCSV,
  useGetIdentity,
  useListContext,
  useTranslate,
  type Exporter,
} from "ra-core";
import { ExportButton } from "@/components/admin/export-button";
import { List } from "@/components/admin/list";
import { ReferenceInput } from "@/components/admin/reference-input";
import { SelectInput } from "@/components/admin/select-input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { TopToolbar } from "../layout/TopToolbar";
import type { Submission } from "../types";
import {
  getPeriodStart,
  toSubmissionCsvRows,
  type SubmissionPeriod,
} from "./submissionModel";
import { SubmissionsTable } from "./SubmissionsTable";

const ALL = "all";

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

const exporter: Exporter<Submission> = (records) =>
  jsonExport(toSubmissionCsvRows(records), {}, (_err: unknown, csv: string) =>
    downloadCSV(csv, "submissions"),
  );

/** Submissions log (read-only): one row per candidate sent to a unit */
export const SubmissionList = () => {
  const translate = useTranslate();
  const filters = [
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
  ];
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
      <PeriodTabs />
      <SubmissionsTable />
    </List>
  );
};

const SubmissionListActions = () => (
  <TopToolbar>
    <MineSwitch />
    <ExportButton />
  </TopToolbar>
);

/** "Mine" filters on the signed-in recruiter who submitted the candidate */
const MineSwitch = () => {
  const translate = useTranslate();
  const { identity } = useGetIdentity();
  const { filterValues, setFilters, displayedFilters } = useListContext();
  const isOn = identity != null && filterValues.submitted_by === identity.id;
  const handleChange = (checked: boolean) => {
    const { submitted_by: _by, ...rest } = filterValues;
    setFilters(
      checked && identity ? { ...rest, submitted_by: identity.id } : rest,
      displayedFilters,
    );
  };
  return (
    <label className="flex items-center gap-2 text-sm">
      <Switch checked={isOn} onCheckedChange={handleChange} />
      {translate("resources.submissions.filters.mine", { _: "Mine" })}
    </label>
  );
};

/** Period tabs drive `submitted_at@gte`; "All" removes it. Boundaries are computed per click. */
const PeriodTabs = () => {
  const translate = useTranslate();
  const { filterValues, setFilters, displayedFilters } = useListContext();
  const active = PERIODS.find(
    ({ period }) => filterValues["submitted_at@gte"] === getPeriodStart(period),
  );
  // a period saved on an earlier day matches no tab: show All unfiltered
  const isStale = filterValues["submitted_at@gte"] != null && !active;
  useEffect(() => {
    if (!isStale) return;
    const { "submitted_at@gte": _from, ...rest } = filterValues;
    setFilters(rest, displayedFilters);
  }, [isStale, filterValues, setFilters, displayedFilters]);
  const handleChange = (value: unknown) => {
    const { "submitted_at@gte": _from, ...rest } = filterValues;
    const period = PERIODS.find((p) => p.period === value);
    setFilters(
      period
        ? { ...rest, "submitted_at@gte": getPeriodStart(period.period) }
        : rest,
      displayedFilters,
    );
  };
  return (
    <Tabs
      value={active?.period ?? ALL}
      onValueChange={handleChange}
      className="mb-2"
    >
      <TabsList>
        <TabsTrigger value={ALL}>
          {translate("resources.submissions.periods.all", { _: "All" })}
        </TabsTrigger>
        {PERIODS.map(({ period, label, _ }) => (
          <TabsTrigger key={period} value={period}>
            {translate(label, { _ })}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
};
