import { useGetIdentity, useListContext, useTranslate } from "ra-core";
import { CreateButton } from "@/components/admin/create-button";
import { DataTable } from "@/components/admin/data-table";
import { ExportButton } from "@/components/admin/export-button";
import { List } from "@/components/admin/list";
import { ListPagination } from "@/components/admin/list-pagination";
import { SortButton } from "@/components/admin/sort-button";

import { DataImportButton } from "../dataImport/DataImportButton";
import { TopToolbar } from "../layout/TopToolbar";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Company } from "../types";
import { formatClientTerms } from "./clientTerms";
import { CompanyAvatar } from "./CompanyAvatar";
import { CompanyEmpty } from "./CompanyEmpty";
import { CompanyListFilter } from "./CompanyListFilter";
import { RecruiterName } from "./RecruiterName";

export const CompanyList = () => {
  const { identity } = useGetIdentity();
  if (!identity) return null;
  return (
    <List
      title={false}
      perPage={25}
      sort={{ field: "name", order: "ASC" }}
      actions={<CompanyListActions />}
      pagination={<ListPagination rowsPerPageOptions={[10, 25, 50, 100]} />}
    >
      <CompanyListLayout />
    </List>
  );
};

const CompanyListLayout = () => {
  const { data, isPending, filterValues } = useListContext();
  const hasFilters = filterValues && Object.keys(filterValues).length > 0;

  if (isPending) return null;
  if (!data?.length && !hasFilters) return <CompanyEmpty />;

  return (
    <div className="w-full flex flex-row gap-8">
      <CompanyListFilter />
      <div className="flex flex-col flex-1 gap-4 min-w-0">
        <CompanyTable />
      </div>
    </div>
  );
};

/** Clients as a table: name, industry, open jobs, terms, recruiter */
const CompanyTable = () => {
  const translate = useTranslate();
  const configuration = useConfigurationContext();
  const sectorLabel = (sector: string) =>
    configuration.companySectors.find((s) => s.value === sector)?.label ??
    sector;

  return (
    <DataTable<Company> rowClick="show" bulkActionButtons={false}>
      <DataTable.Col<Company>
        source="name"
        label={translate("resources.companies.fields.name", { _: "Name" })}
        render={(record) => (
          <span className="flex items-center gap-2 font-medium">
            <CompanyAvatar record={record} width={20} height={20} />
            {record.name}
          </span>
        )}
      />
      <DataTable.Col<Company>
        source="sector"
        label={translate("resources.companies.fields.industry", {
          _: "Industry",
        })}
        render={(record) => sectorLabel(record.sector)}
      />
      <DataTable.NumberCol
        source="nb_open_jobs"
        label={translate("resources.companies.fields.nb_open_jobs", {
          _: "Open jobs",
        })}
      />
      <DataTable.Col<Company>
        source="fee_percent"
        label={translate("resources.companies.fields.terms", { _: "Terms" })}
        render={(record) => formatClientTerms(record, configuration, translate)}
      />
      <DataTable.Col<Company>
        source="sales_id"
        label={translate("resources.companies.fields.recruiter", {
          _: "Recruiter",
        })}
        render={(record) => <RecruiterName id={record.sales_id} />}
      />
    </DataTable>
  );
};

const CompanyListActions = () => {
  const translate = useTranslate();
  return (
    <TopToolbar>
      <SortButton fields={["name", "created_at", "nb_open_jobs"]} />
      <DataImportButton resource="companies" />
      <ExportButton />
      <CreateButton
        label={translate("resources.companies.action.new_client", {
          _: "New client",
        })}
      />
    </TopToolbar>
  );
};
