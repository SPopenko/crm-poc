import {
  useCreatePath,
  useGetIdentity,
  useListContext,
  useTranslate,
} from "ra-core";
import { Link } from "react-router";
import { CreateButton } from "@/components/admin/create-button";
import { ExportButton } from "@/components/admin/export-button";
import { List } from "@/components/admin/list";
import { ListPagination } from "@/components/admin/list-pagination";
import { SortButton } from "@/components/admin/sort-button";

import { DataImportButton } from "../dataImport/DataImportButton";
import { TopToolbar } from "../layout/TopToolbar";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Company } from "../types";
import { CompanyAvatar } from "./CompanyAvatar";
import { CompanyEmpty } from "./CompanyEmpty";
import { CompanyListFilter } from "./CompanyListFilter";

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
    <div className="w-full flex flex-col gap-4 md:flex-row md:gap-8">
      <CompanyListFilter />
      <div className="flex flex-col flex-1 gap-4 min-w-0">
        <CompanyCards />
      </div>
    </div>
  );
};

/** Units as a card grid: name, type and region, open vacancies, recruiters */
const CompanyCards = () => {
  const { data } = useListContext<Company>();
  return (
    <ul
      aria-label="Units"
      className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(200px,1fr))]"
    >
      {data?.map((record) => (
        <li key={record.id}>
          <CompanyCard record={record} />
        </li>
      ))}
    </ul>
  );
};

const CompanyCard = ({ record }: { record: Company }) => {
  const translate = useTranslate();
  const createPath = useCreatePath();
  const { unitTypes } = useConfigurationContext();
  const unitType =
    unitTypes.find((type) => type.value === record.unit_type)?.label ??
    record.unit_type;
  const openJobs = record.nb_open_jobs ?? 0;
  const recruiters = record.open_recruiter_ids?.length ?? 0;
  return (
    <Link
      to={createPath({ resource: "companies", type: "show", id: record.id })}
      className="flex h-full min-h-44 flex-col items-center rounded-xl border bg-card p-4 text-center text-card-foreground hover:bg-muted/50"
    >
      <CompanyAvatar record={record} />
      <span className="mt-3 font-semibold">{record.name}</span>
      <span className="text-sm text-muted-foreground">
        {[unitType, record.region].filter(Boolean).join(" · ")}
      </span>
      <span className="mt-auto flex w-full justify-between gap-2 pt-4 text-sm">
        <span className={openJobs ? "font-medium" : "text-muted-foreground"}>
          {openJobs
            ? translate("units.open_vacancies", {
                smart_count: openJobs,
                _: "%{smart_count} open vacancy |||| %{smart_count} open vacancies",
              })
            : translate("units.no_open_vacancies", {
                _: "No open vacancies",
              })}
        </span>
        <span className="text-muted-foreground">
          {recruiters
            ? translate("units.recruiters", {
                smart_count: recruiters,
                _: "%{smart_count} recruiter |||| %{smart_count} recruiters",
              })
            : openJobs
              ? translate("units.unassigned", { _: "Unassigned" })
              : null}
        </span>
      </span>
    </Link>
  );
};

const CompanyListActions = () => {
  const translate = useTranslate();
  return (
    <TopToolbar>
      <SortButton fields={["name", "created_at", "nb_open_jobs"]} />
      <DataImportButton resource="companies" />
      <ExportButton />
      <CreateButton label={translate("units.new_unit", { _: "New unit" })} />
    </TopToolbar>
  );
};
