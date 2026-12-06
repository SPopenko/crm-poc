import { useGetList, useListContext } from "ra-core";
import { DataTable } from "@/components/admin/data-table";
import { DateField } from "@/components/admin/date-field";
import { List } from "@/components/admin/list";

import { candidateName } from "../applications/dialogs/candidateName";
import { salesName } from "../applications/salesName";
import { useApplicationTranslate } from "../applications/useApplicationTranslate";
import type { PlacementSummary, Sale } from "../types";

const DAY_MS = 24 * 60 * 60 * 1000;
const PERIODS = ["all", "30", "90", "year"] as const;
type Period = (typeof PERIODS)[number];

const periodStart = (period: Period, now: Date): string | undefined => {
  if (period === "all") return undefined;
  if (period === "year") return `${now.getUTCFullYear()}-01-01`;
  return new Date(now.getTime() - Number(period) * DAY_MS)
    .toISOString()
    .slice(0, 10);
};

const PlacementFilters = () => {
  const t = useApplicationTranslate();
  const { filterValues, setFilters } = useListContext();
  const { data: sales = [] } = useGetList<Sale>("sales", {
    pagination: { page: 1, perPage: 200 },
    sort: { field: "first_name", order: "ASC" },
  });
  const since = filterValues["placed_at@gte"] as string | undefined;
  const period =
    PERIODS.find((item) => periodStart(item, new Date()) === since) ?? "all";
  const update = (changes: Record<string, unknown>) => {
    const next = { ...filterValues, ...changes };
    for (const key of Object.keys(next)) {
      if (next[key] == null || next[key] === "") delete next[key];
    }
    setFilters(next, {});
  };
  return (
    <div className="mb-2 flex flex-wrap gap-2 text-sm">
      <select
        aria-label={t("period")}
        className="rounded-md border bg-background px-2 py-1"
        value={period}
        onChange={(event) =>
          update({
            "placed_at@gte": periodStart(
              event.target.value as Period,
              new Date(),
            ),
          })
        }
      >
        <option value="all">{t("period_all")}</option>
        <option value="30">{t("period_30")}</option>
        <option value="90">{t("period_90")}</option>
        <option value="year">{t("period_year")}</option>
      </select>
      <select
        aria-label={t("recruiter")}
        className="rounded-md border bg-background px-2 py-1"
        value={String(filterValues["sales_id@eq"] ?? "")}
        onChange={(event) => update({ "sales_id@eq": event.target.value })}
      >
        <option value="">{t("all_recruiters")}</option>
        {sales.map((sale) => (
          <option key={sale.id} value={String(sale.id)}>
            {salesName(sale)}
          </option>
        ))}
      </select>
    </div>
  );
};

/** Every placement with its fee and guarantee, filterable by period and recruiter */
export const PlacementList = () => {
  const t = useApplicationTranslate();
  return (
    <List
      resource="placements_summary"
      sort={{ field: "placed_at", order: "DESC" }}
      perPage={25}
      title={t("placements_title")}
    >
      <PlacementFilters />
      <DataTable<PlacementSummary>
        rowClick={(_, __, record) => `/jobs/${record.job_id}/show`}
        bulkActionButtons={false}
      >
        <DataTable.Col
          label={t("candidate")}
          render={(record: PlacementSummary) => candidateName(record)}
        />
        <DataTable.Col source="job_title" label={t("job")} />
        <DataTable.Col source="company_name" label={t("client")} />
        <DataTable.Col source="start_date" label={t("start")}>
          <DateField source="start_date" />
        </DataTable.Col>
        <DataTable.NumberCol source="fee_amount" label={t("fee")} />
        <DataTable.Col source="guarantee_end_date" label={t("guarantee_end")}>
          <DateField source="guarantee_end_date" />
        </DataTable.Col>
        <DataTable.Col
          label={t("invoice_status")}
          render={(record: PlacementSummary) =>
            t(`invoice_${record.invoice_status}`)
          }
        />
        <DataTable.Col source="recruiter_name" label={t("recruiter")} />
      </DataTable>
    </List>
  );
};
