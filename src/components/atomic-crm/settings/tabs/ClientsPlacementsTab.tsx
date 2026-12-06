import { useMemo } from "react";
import { required } from "ra-core";
import { Separator } from "@/components/ui/separator";
import { AutocompleteInput } from "@/components/admin/autocomplete-input";
import { NumberInput } from "@/components/admin/number-input";

import { LabeledValuesInput } from "./LabeledValuesInput";
import { SettingsSection, SettingsSubheading } from "./SettingsSection";

const getCurrencyChoices = () => {
  const displayNames = new Intl.DisplayNames(
    typeof navigator !== "undefined"
      ? (navigator.languages as string[])
      : ["en"],
    { type: "currency" },
  );
  return Intl.supportedValuesOf("currency").map((code) => ({
    id: code,
    name: `${code} – ${displayNames.of(code)}`,
  }));
};

/** Owned by E01 (settings building blocks) */
export const ClientsPlacementsTab = () => {
  const currencyChoices = useMemo(() => getCurrencyChoices(), []);
  return (
    <SettingsSection title="crm.settings.sections.clients_placements">
      <SettingsSubheading title="crm.settings.clients.currency" />
      <AutocompleteInput
        source="currency"
        label={false}
        choices={currencyChoices}
        inputText={(choice) => choice?.id}
        modal
      />
      <div className="flex gap-4">
        <NumberInput
          source="defaultFeePercent"
          label="crm.settings.clients.default_fee_percent"
          validate={required()}
        />
        <NumberInput
          source="guaranteeDays"
          label="crm.settings.clients.guarantee_days"
          validate={required()}
        />
      </div>
      <Separator />
      <SettingsSubheading title="crm.settings.companies.sectors" />
      <LabeledValuesInput source="companySectors" />
      <Separator />
      <SettingsSubheading title="crm.settings.clients.rejection_reasons" />
      <LabeledValuesInput source="rejectionReasons" />
    </SettingsSection>
  );
};
