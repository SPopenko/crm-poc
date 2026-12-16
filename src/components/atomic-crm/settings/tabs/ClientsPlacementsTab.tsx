import { useMemo } from "react";
import { maxValue, minValue, number, required, useLocaleState } from "ra-core";
import { Separator } from "@/components/ui/separator";
import { AutocompleteInput } from "@/components/admin/autocomplete-input";
import { NumberInput } from "@/components/admin/number-input";

import { LabeledValuesInput } from "./LabeledValuesInput";
import { ResetTabButton } from "./ResetTabButton";
import { SettingsSection, SettingsSubheading } from "./SettingsSection";

const getCurrencyChoices = (locale: string) => {
  const displayNames = new Intl.DisplayNames([locale], { type: "currency" });
  return Intl.supportedValuesOf("currency").map((code) => ({
    id: code,
    name: `${code} – ${displayNames.of(code)}`,
  }));
};

const MAX_GUARANTEE_DAYS = 730;

const validateFeePercent = [required(), number(), minValue(0), maxValue(100)];

const validateGuaranteeDays = [
  required(),
  number(),
  minValue(0),
  maxValue(MAX_GUARANTEE_DAYS),
  (value: unknown) =>
    Number.isInteger(Number(value))
      ? undefined
      : "crm.settings.clients.whole_days",
];

/** Owned by E01 (settings building blocks) */
export const ClientsPlacementsTab = () => {
  const [locale] = useLocaleState();
  const currencyChoices = useMemo(() => getCurrencyChoices(locale), [locale]);
  return (
    <SettingsSection
      title="crm.settings.sections.clients_placements"
      actions={
        <ResetTabButton
          keys={[
            "defaultFeePercent",
            "guaranteeDays",
            "currency",
            "companySectors",
            "unitTypes",
          ]}
        />
      }
    >
      <div className="flex gap-4">
        <NumberInput
          source="defaultFeePercent"
          label="crm.settings.clients.default_fee_percent"
          helperText="crm.settings.clients.default_fee_percent_help"
          validate={validateFeePercent}
        />
        <NumberInput
          source="guaranteeDays"
          label="crm.settings.clients.guarantee_days"
          helperText="crm.settings.clients.guarantee_days_help"
          validate={validateGuaranteeDays}
        />
      </div>
      <SettingsSubheading title="crm.settings.clients.currency" />
      <AutocompleteInput
        source="currency"
        label={false}
        choices={currencyChoices}
        inputText={(choice) => choice?.id}
        validate={required()}
        modal
      />
      <Separator />
      <SettingsSubheading title="crm.settings.clients.industries" />
      <LabeledValuesInput source="companySectors" />
      <Separator />
      <SettingsSubheading title="crm.settings.clients.unit_types" />
      <LabeledValuesInput source="unitTypes" />
    </SettingsSection>
  );
};
