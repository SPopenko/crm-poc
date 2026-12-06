import { useTranslate } from "ra-core";
import { DataTable } from "@/components/admin/data-table";
import { DateField } from "@/components/admin/date-field";
import { ReferenceManyField } from "@/components/admin/reference-many-field";

import { useConfigurationContext } from "../root/ConfigurationContext";
import type { PlacementSummary } from "../types";

/** The client's placements: candidate, job, start, fee, guarantee end, invoice */
export const CompanyPlacementsTab = () => {
  const translate = useTranslate();
  const { currency } = useConfigurationContext();
  return (
    <ReferenceManyField
      reference="placements_summary"
      target="company_id"
      sort={{ field: "start_date", order: "DESC" }}
      perPage={100}
      empty={
        <p className="text-sm text-muted-foreground py-4">
          {translate("resources.companies.empty_placements", {
            _: "No placements yet.",
          })}
        </p>
      }
    >
      <DataTable<PlacementSummary>
        rowClick={(_, __, record) => `/jobs/${record.job_id}/show`}
        bulkActionButtons={false}
      >
        <DataTable.Col<PlacementSummary>
          source="last_name"
          label="resources.submissions.fields.candidate"
          render={(placement) =>
            [placement.first_name, placement.last_name]
              .filter(Boolean)
              .join(" ")
          }
        />
        <DataTable.Col<PlacementSummary>
          source="job_title"
          label="resources.submissions.fields.job_title"
        />
        <DataTable.Col<PlacementSummary>
          source="start_date"
          label="resources.placements.fields.start_date"
        >
          <DateField source="start_date" />
        </DataTable.Col>
        <DataTable.NumberCol
          source="fee_amount"
          label="resources.placements.fields.fee_amount"
          options={{ style: "currency", currency, maximumFractionDigits: 0 }}
        />
        <DataTable.Col<PlacementSummary>
          source="guarantee_end_date"
          label="resources.placements.fields.guarantee_end_date"
        >
          <DateField source="guarantee_end_date" />
        </DataTable.Col>
        <DataTable.Col<PlacementSummary>
          source="invoice_status"
          label={translate("resources.placements.fields.invoice_status", {
            _: "Invoice",
          })}
          render={(placement) =>
            translate(
              `resources.placements.invoice_statuses.${placement.invoice_status}`,
              { _: placement.invoice_status.replace("_", " ") },
            )
          }
        />
      </DataTable>
    </ReferenceManyField>
  );
};
