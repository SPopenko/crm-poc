import { useLocaleState, useRecordContext, useTranslate } from "ra-core";
import { Pencil } from "lucide-react";
import { Link } from "react-router";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Company } from "../types";
import { formatClientTerms } from "./clientTerms";

/** "18% · Contingency · Exclusive · 90-day guarantee" with an Edit link */
export const ClientTermsCard = () => {
  const translate = useTranslate();
  const [locale] = useLocaleState();
  const configuration = useConfigurationContext();
  const company = useRecordContext<Company>();
  if (!company) return null;

  const retainer =
    company.fee_type === "retained" && company.retainer_amount
      ? company.retainer_amount.toLocaleString(locale, {
          style: "currency",
          currency: configuration.currency,
          maximumFractionDigits: 0,
        })
      : null;

  return (
    <div
      className="flex items-center justify-between gap-4 rounded-md border px-4 py-3"
      data-testid="client-terms"
    >
      <div className="flex flex-col">
        <span className="text-xs text-muted-foreground">
          {translate("resources.companies.field_categories.terms", {
            _: "Commercial terms",
          })}
        </span>
        <span className="font-medium">
          {formatClientTerms(company, configuration, translate, {
            withGuarantee: true,
          })}
        </span>
        {retainer ? (
          <span className="text-xs text-muted-foreground">
            {translate("resources.companies.terms.retainer", {
              amount: retainer,
              _: "Retainer %{amount}",
            })}
          </span>
        ) : null}
      </div>
      <Link
        to={`/companies/${company.id}`}
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
      >
        <Pencil className="h-4 w-4" />
        {translate("ra.action.edit")}
      </Link>
    </div>
  );
};
