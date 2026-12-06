import { useGetList, useNotify, useRefresh, useUpdate } from "ra-core";

import type { ApplicationSummary, InvoiceStatus, Placement } from "../types";
import { useApplicationTranslate } from "./useApplicationTranslate";

const INVOICE_STATUSES: InvoiceStatus[] = ["not_invoiced", "invoiced", "paid"];

const formatMoney = (value: number) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(value);

/** The placement of the application, its fee and guarantee, with an editable invoice status */
export const ApplicationPlacementSection = ({
  application,
}: {
  application: ApplicationSummary;
}) => {
  const t = useApplicationTranslate();
  const notify = useNotify();
  const refresh = useRefresh();
  const [update] = useUpdate();
  const { data: placements } = useGetList<Placement>("placements", {
    filter: { application_id: application.id },
    pagination: { page: 1, perPage: 1 },
    sort: { field: "placed_at", order: "DESC" },
  });
  const placement = placements?.[0];
  if (!placement) return null;
  return (
    <section className="space-y-1" aria-label={t("placement")}>
      <h3 className="text-muted-foreground">{t("placement")}</h3>
      <dl className="grid grid-cols-2 gap-x-2 gap-y-1 text-sm">
        <dt className="text-muted-foreground">{t("placement_salary")}</dt>
        <dd>{formatMoney(placement.salary)}</dd>
        <dt className="text-muted-foreground">{t("placement_start_date")}</dt>
        <dd>{placement.start_date}</dd>
        <dt className="text-muted-foreground">{t("fee_percent")}</dt>
        <dd>{placement.fee_percent}%</dd>
        <dt className="text-muted-foreground">{t("fee_amount")}</dt>
        <dd>{formatMoney(placement.fee_amount)}</dd>
        <dt className="text-muted-foreground">{t("guarantee_end")}</dt>
        <dd>{placement.guarantee_end_date ?? "—"}</dd>
        <dt className="text-muted-foreground">{t("invoice_status")}</dt>
        <dd>
          <select
            aria-label={t("invoice_status")}
            className="rounded-md border bg-background px-2 py-1 text-xs"
            value={placement.invoice_status}
            onChange={(event) =>
              update(
                "placements",
                {
                  id: placement.id,
                  data: {
                    invoice_status: event.target.value as InvoiceStatus,
                  },
                  previousData: placement,
                },
                {
                  onSuccess: () => {
                    notify(t("invoice_updated"), { type: "success" });
                    refresh();
                  },
                },
              )
            }
          >
            {INVOICE_STATUSES.map((value) => (
              <option key={value} value={value}>
                {t(`invoice_${value}`)}
              </option>
            ))}
          </select>
        </dd>
      </dl>
    </section>
  );
};
