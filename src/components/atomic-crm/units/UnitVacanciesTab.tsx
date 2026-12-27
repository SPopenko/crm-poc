import { useState } from "react";
import { useRecordContext, useTranslate } from "ra-core";
import { Plus } from "lucide-react";
import { DataTable } from "@/components/admin/data-table";
import { ReferenceManyField } from "@/components/admin/reference-many-field";
import { Button } from "@/components/ui/button";

import type { Unit, VacancySummary } from "../types";
import { VacancyCreateSheet } from "../vacancies/VacancyCreateSheet";
import { useUnitApplications } from "./useUnitApplications";
import { countFilledByVacancy } from "./unitStats";

export const NewVacancyButton = () => {
  const translate = useTranslate();
  const unit = useRecordContext<Unit>();
  const [isOpen, setIsOpen] = useState(false);
  if (!unit) return null;
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setIsOpen(true)}
      >
        <Plus className="h-4 w-4" />
        {translate("units.new_vacancy", { _: "New vacancy" })}
      </Button>
      <VacancyCreateSheet
        open={isOpen}
        onOpenChange={setIsOpen}
        unitId={unit.id}
      />
    </>
  );
};

/** The unit's vacancies: status, position code, openings filled, funnel, recruiter, decision-maker */
export const UnitVacanciesTab = () => {
  const translate = useTranslate();
  const unit = useRecordContext<Unit>();
  const { data: applications = [] } = useUnitApplications(unit?.id);
  const filled = countFilledByVacancy(applications);
  const dash = <span className="text-muted-foreground">—</span>;
  return (
    <div className="flex flex-col gap-2">
      <ReferenceManyField
        reference="vacancies_summary"
        target="unit_id"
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
        <DataTable<VacancySummary>
          rowClick={(id) => `/vacancies/${id}/show`}
          bulkActionButtons={false}
        >
          <DataTable.Col
            source="title"
            label="resources.vacancies.fields.title"
          />
          <DataTable.Col<VacancySummary>
            source="status"
            label="resources.vacancies.fields.status"
            render={(vacancy) =>
              translate(`resources.vacancies.statuses.${vacancy.status}`, {
                _: vacancy.status,
              })
            }
          />
          <DataTable.Col<VacancySummary>
            label={translate("units.fields.position_code", {
              _: "Position code",
            })}
            render={(vacancy) => vacancy.position_code || dash}
          />
          <DataTable.Col<VacancySummary>
            label={translate("units.fields.filled", { _: "Filled" })}
            render={(vacancy) =>
              translate("units.filled_of", {
                filled: filled.get(String(vacancy.id)) ?? 0,
                openings: vacancy.openings,
                _: "%{filled} of %{openings}",
              })
            }
          />
          <DataTable.NumberCol
            source="active_count"
            label={translate("units.fields.in_funnel", { _: "In funnel" })}
          />
          <DataTable.Col<VacancySummary>
            label={translate("resources.units.fields.recruiter", {
              _: "Recruiter",
            })}
            render={(vacancy) => vacancy.recruiter_name || dash}
          />
          <DataTable.Col<VacancySummary>
            label={translate("units.fields.decision_maker", {
              _: "Decision-maker",
            })}
            render={(vacancy) => vacancy.decision_maker_name || dash}
          />
        </DataTable>
      </ReferenceManyField>
    </div>
  );
};
