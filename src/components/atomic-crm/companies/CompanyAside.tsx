import { Globe, Phone } from "lucide-react";
import { useCanAccess, useRecordContext, useTranslate } from "ra-core";
import { DeleteButton } from "@/components/admin/delete-button";
import { ShowButton } from "@/components/admin/show-button";
import { TextField } from "@/components/admin/text-field";
import { UrlField } from "@/components/admin/url-field";

import { AsideSection } from "../misc/AsideSection";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Company } from "../types";
import { UnitQuarterPanel } from "./UnitQuarterPanel";

interface CompanyAsideProps {
  link?: string;
}

export const CompanyAside = ({ link = "edit" }: CompanyAsideProps) => {
  const record = useRecordContext<Company>();
  const translate = useTranslate();
  // Deleting a unit cascades to its vacancies: administrators only
  const { canAccess: canDelete } = useCanAccess({
    resource: "companies",
    action: "delete",
  });
  if (!record) return null;

  return (
    <div className="hidden sm:block w-92 min-w-92 space-y-4">
      {link !== "edit" && (
        <div className="flex flex-row space-x-1">
          <ShowButton label={translate("resources.companies.action.show")} />
        </div>
      )}

      <UnitDetails record={record} />

      {link === "edit" ? <UnitQuarterPanel record={record} /> : null}

      {link !== "edit" && canDelete === true && (
        <div className="mt-6 pt-6 border-t hidden sm:flex flex-col gap-2 items-start">
          <DeleteButton
            className="h-6 cursor-pointer hover:bg-destructive/10! text-destructive! border-destructive! focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40"
            size="sm"
          />
        </div>
      )}
    </div>
  );
};

/** Unit type, region, address, contacts and notes */
export const UnitDetails = ({ record }: { record: Company }) => {
  const translate = useTranslate();
  const { unitTypes } = useConfigurationContext();
  const unitType =
    unitTypes.find((type) => type.value === record.unit_type)?.label ??
    record.unit_type;
  const address = [
    record.address,
    record.city,
    record.zipcode,
    record.state_abbr,
    record.country,
  ].filter(Boolean);

  return (
    <AsideSection title={translate("units.details", { _: "Unit details" })}>
      {unitType ? (
        <span>
          {translate("units.fields.unit_type", { _: "Unit type" })}: {unitType}
        </span>
      ) : null}
      {record.region ? (
        <span>
          {translate("units.fields.region", { _: "Region" })}: {record.region}
        </span>
      ) : null}
      {address.length ? <span>{address.join(", ")}</span> : null}
      {record.website ? (
        <div className="flex flex-row items-center gap-1 min-h-[24px]">
          <Globe className="w-4 h-4" />
          <UrlField
            source="website"
            target="_blank"
            rel="noopener"
            content={record.website
              .replace("http://", "")
              .replace("https://", "")}
          />
        </div>
      ) : null}
      {record.phone_number ? (
        <div className="flex flex-row items-center gap-1 min-h-[24px]">
          <Phone className="w-4 h-4" />
          <TextField source="phone_number" />
        </div>
      ) : null}
      {record.notes ? (
        <p className="text-sm text-muted-foreground">{record.notes}</p>
      ) : null}
    </AsideSection>
  );
};
