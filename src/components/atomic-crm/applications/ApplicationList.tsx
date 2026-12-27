import { List } from "@/components/admin/list";
import { DataTable } from "@/components/admin/data-table";

import type { ApplicationSummary } from "../types";
import { candidateName } from "./dialogs/candidateName";
import { applicationPanelPath } from "./applicationPanelPath";
import { useApplicationTranslate } from "./useApplicationTranslate";

/**
 * Every application across vacancies, most recently moved first. A row opens the
 * application panel on its vacancy board.
 */
export const ApplicationList = () => {
  const t = useApplicationTranslate();
  return (
    <List
      resource="applications_summary"
      sort={{ field: "stage_entered_at", order: "DESC" }}
      perPage={25}
      title={t("list_title")}
    >
      <DataTable<ApplicationSummary>
        rowClick={(_, __, record) => applicationPanelPath(record)}
        bulkActionButtons={false}
      >
        <DataTable.Col
          label={t("candidate")}
          render={(record: ApplicationSummary) => candidateName(record)}
        />
        <DataTable.Col source="vacancy_title" label={t("vacancy")} />
        <DataTable.Col source="unit_name" label={t("unit")} />
        <DataTable.Col source="stage_name" label={t("stage")} />
        <DataTable.NumberCol
          source="days_in_stage"
          label={t("days_in_stage")}
        />
      </DataTable>
    </List>
  );
};
