import { RecordContextProvider, useDataProvider, useTranslate } from "ra-core";
import type { Identifier } from "ra-core";

import { toLocalIsoDate } from "../candidates/candidateProfile";
import { CreateSheet } from "../misc/CreateSheet";
import type { Vacancy, Pipeline } from "../types";
import { VacancyInputs } from "./VacancyInputs";
import { getNewVacancyDefaults } from "./vacancyModel";

export interface VacancyCreateSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Preselected unit, e.g. when opened from a unit page */
  unitId?: Identifier;
}

/** "New vacancy" sheet; opens the vacancy page once saved */
export const VacancyCreateSheet = ({
  open,
  onOpenChange,
  unitId,
}: VacancyCreateSheetProps) => {
  const translate = useTranslate();
  const dataProvider = useDataProvider();
  if (!open) return null;

  // a vacancy always gets the single recruitment pipeline
  const withPipeline = async (
    data: Partial<Vacancy>,
  ): Promise<Partial<Vacancy>> => {
    const { data: pipelines } = await dataProvider.getList<Pipeline>(
      "pipelines",
      {
        pagination: { page: 1, perPage: 1 },
        sort: { field: "id", order: "ASC" },
        filter: {},
      },
    );
    return {
      ...data,
      pipeline_id: data.pipeline_id ?? pipelines[0]?.id,
    };
  };

  return (
    // no record: the form must not start from the page's record (e.g. a unit)
    <RecordContextProvider value={undefined}>
      <CreateSheet
        resource="vacancies"
        open={open}
        onOpenChange={onOpenChange}
        title={translate("resources.vacancies.action.new", {
          _: "New vacancy",
        })}
        defaultValues={getNewVacancyDefaults(unitId)}
        transform={async (data: Partial<Vacancy>) => ({
          ...(await withPipeline(data)),
          opened_at: data.opened_at ?? toLocalIsoDate(new Date()),
          created_at: new Date().toISOString(),
        })}
      >
        <VacancyInputs />
      </CreateSheet>
    </RecordContextProvider>
  );
};
