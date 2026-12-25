import { Briefcase, Building, Users } from "lucide-react";
import {
  FilterLiveForm,
  useGetIdentity,
  useGetList,
  useTranslate,
} from "ra-core";
import { ToggleFilterButton } from "@/components/admin/toggle-filter-button";
import { SearchInput } from "@/components/admin/search-input";

import { FilterCategory } from "../filters/FilterCategory";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Sale } from "../types";

const MAX_DISPLAYED_RECRUITERS = 20;

/** Recruiters who work an open vacancy of the unit, as a contains filter */
const recruiterFilter = (id: unknown) => ({
  "open_recruiter_ids@cs": `{${id}}`,
});

export const CompanyListFilter = () => {
  const { identity } = useGetIdentity();
  const { unitTypes } = useConfigurationContext();
  const translate = useTranslate();
  const { data: sales } = useGetList<Sale>("sales", {
    pagination: { page: 1, perPage: MAX_DISPLAYED_RECRUITERS },
    sort: { field: "last_name", order: "ASC" },
    filter: { "disabled@neq": true, "id@neq": identity?.id },
  });
  return (
    <div className="w-full md:w-52 md:min-w-52 flex flex-col gap-8">
      <FilterLiveForm>
        <SearchInput source="q" />
      </FilterLiveForm>

      <FilterCategory
        icon={<Briefcase className="h-4 w-4" />}
        label={translate("units.filters.vacancies", { _: "Vacancies" })}
      >
        <ToggleFilterButton
          className="w-full justify-between"
          label={translate("units.filters.has_open_vacancies", {
            _: "Has open vacancies",
          })}
          value={{ "nb_open_jobs@gt": 0 }}
        />
      </FilterCategory>

      <FilterCategory
        icon={<Building className="h-4 w-4" />}
        label={translate("units.filters.unit_type", { _: "Unit type" })}
      >
        {unitTypes.map((type) => (
          <ToggleFilterButton
            className="w-full justify-between"
            label={type.label}
            key={type.value}
            value={{ unit_type: type.value }}
          />
        ))}
      </FilterCategory>

      <FilterCategory
        icon={<Users className="h-4 w-4" />}
        label={translate("resources.companies.fields.recruiter", {
          _: "Recruiter",
        })}
      >
        <ToggleFilterButton
          className="w-full justify-between"
          label={translate("crm.common.me")}
          value={recruiterFilter(identity?.id)}
        />
        {sales?.map((sale) => (
          <ToggleFilterButton
            key={sale.id}
            className="w-full justify-between"
            label={
              <span className="min-w-0 truncate">
                {sale.first_name} {sale.last_name}
              </span>
            }
            value={recruiterFilter(sale.id)}
          />
        ))}
        <ToggleFilterButton
          className="w-full justify-between"
          label={translate("units.unassigned", { _: "Unassigned" })}
          value={{ "nb_unassigned_open_jobs@gt": 0 }}
        />
      </FilterCategory>
    </div>
  );
};
