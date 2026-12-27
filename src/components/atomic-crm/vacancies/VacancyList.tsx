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

import type { VacancyStatus, VacancySummary } from "../types";
import { VacancyBulkActions } from "./bulk/VacancyBulkActions";
import { VacancyImportButton } from "./import/VacancyImportDialog";
import { VacancyCreateSheet } from "./VacancyCreateSheet";
import { VACANCY_STATUSES } from "./vacancyModel";
import { PipelineMiniBar } from "./PipelineMiniBar";

const ALL = "all";

const getVacancyFilters = (translate: (key: string, o?: object) => string) => [
  <SearchInput
    key="q"
    source="q"
    alwaysOn
    className="w-96 max-w-[calc(100vw-2rem)]"
    placeholder={translate("resources.vacancies.list.search", {
      _: "Search title, position code, skills",
    })}
  />,
  <ReferenceInput key="unit_id" source="unit_id" reference="units" alwaysOn>
    <AutocompleteInput
      label={false}
      placeholder={translate("resources.vacancies.fields.unit_id")}
      optionText="name"
      helperText={false}
    />
  </ReferenceInput>,
];

/** Vacancies list: status tabs, search, unit filter, Mine switch, stage chips */
export const VacancyList = () => {
  const translate = useTranslate();
  return (
    <List
      resource="vacancies_summary"
      sort={{ field: "opened_at", order: "DESC" }}
      filterDefaultValues={{ status: "active" }}
      perPage={25}
      actions={<VacancyListActions />}
      exporter={exporter}
      title={translate("resources.vacancies.name", { smart_count: 2 })}
    >
      <VacancyStatusTabs />
      <div className="mb-3 flex flex-wrap items-end gap-x-4 gap-y-2">
        <FilterForm filters={getVacancyFilters(translate)} />
        <MineSwitch />
      </div>
      <VacancyTable />
    </List>
  );
};

const VacancyListActions = () => {
  const translate = useTranslate();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <VacancyImportButton />
      <ExportButton exporter={exporter} />
      <Button onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        {translate("resources.vacancies.action.new", { _: "New vacancy" })}
      </Button>
      <VacancyCreateSheet open={open} onOpenChange={setOpen} />
    </div>
  );
};

/** "Mine" filters on the signed-in recruiter (staff_id) */
const MineSwitch = () => {
  const translate = useTranslate();
  const { identity } = useGetIdentity();
  const { filterValues, setFilters, displayedFilters } = useListContext();
  const isOn = identity != null && filterValues.staff_id === identity.id;
  const handleChange = (checked: boolean) => {
    const { staff_id: _staffId, ...rest } = filterValues;
    setFilters(
      checked && identity ? { ...rest, staff_id: identity.id } : rest,
      displayedFilters,
    );
  };
  return (
    <label className="flex h-9 items-center gap-2 text-sm">
      <Switch checked={isOn} onCheckedChange={handleChange} />
      {translate("resources.vacancies.list.mine", { _: "Mine" })}
    </label>
  );
};

/** Status tabs drive the `status` filter; "All" removes it */
const VacancyStatusTabs = () => {
  const translate = useTranslate();
  const { filterValues, setFilters } = useListContext();
  const current: VacancyStatus | typeof ALL = filterValues.status ?? ALL;
  const handleChange = (value: unknown) => {
    const { status: _status, ...rest } = filterValues;
    setFilters(value === ALL ? rest : { ...rest, status: value });
  };
  return (
    <Tabs value={current} onValueChange={handleChange} className="mb-2">
      <TabsList className="max-w-full justify-start overflow-x-auto">
        {VACANCY_STATUSES.map((status) => (
          <TabsTrigger key={status} value={status}>
            {translate(`resources.vacancies.statuses.${status}`, { _: status })}
          </TabsTrigger>
        ))}
        <TabsTrigger value={ALL}>
          {translate("resources.vacancies.list.all", { _: "All" })}
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
};

const VacancyTable = () => {
  const [locale] = useLocaleState();
  const translate = useTranslate();
  return (
    <DataTable<VacancySummary>
      rowClick={(id) => `/vacancies/${id}/show`}
      bulkActionsToolbar={
        <BulkActionsToolbar>
          <VacancyBulkActions />
        </BulkActionsToolbar>
      }
    >
      <DataTable.Col
        source="title"
        label="resources.vacancies.fields.title"
        render={(vacancy) => (
          <span className="font-medium">{vacancy.title}</span>
        )}
      />
      <DataTable.Col
        source="unit_name"
        label="resources.vacancies.fields.unit_id"
        render={(vacancy) => (
          <Link
            to={`/units/${vacancy.unit_id}/show`}
            className="hover:underline"
            onClick={(event) => event.stopPropagation()}
          >
            {vacancy.unit_name}
          </Link>
        )}
      />
      <DataTable.Col
        source="recruiter_name"
        label="resources.vacancies.fields.recruiter"
        render={(vacancy) =>
          vacancy.recruiter_name ? (
            vacancy.recruiter_name
          ) : (
            <span className="text-orange-700 dark:text-orange-400">
              {translate("resources.vacancies.list.unassigned", {
                _: "Unassigned",
              })}
            </span>
          )
        }
      />
      <DataTable.Col
        label="resources.vacancies.fields.pipeline_id"
        disableSort
        render={(vacancy) => (
          <PipelineMiniBar
            pipelineId={vacancy.pipeline_id}
            stageCounts={vacancy.stage_counts}
            activeLabel={translate("resources.vacancies.list.active_count", {
              count: vacancy.active_count ?? 0,
              _: "%{count} active",
            })}
          />
        )}
      />
      <DataTable.Col
        source="opened_at"
        label="resources.vacancies.fields.created"
        render={(vacancy) =>
          vacancy.opened_at
            ? new Date(vacancy.opened_at).toLocaleDateString(locale)
            : null
        }
      />
    </DataTable>
  );
};

const exporter: Exporter<VacancySummary> = (records) => {
  const rows = records.map((vacancy) => ({
    title: vacancy.title,
    unit: vacancy.unit_name,
    status: vacancy.status,
    position_code: vacancy.position_code,
    who_can_apply: vacancy.who_can_apply,
    openings: vacancy.openings,
    recruiter: vacancy.recruiter_name,
    decision_maker: vacancy.decision_maker_name,
    public: vacancy.is_public,
    skills: (vacancy.skills ?? []).join(", "),
    active_candidates: vacancy.active_count,
    created: vacancy.opened_at,
  }));
  return downloadSafeCsv(rows, "vacancies");
};
