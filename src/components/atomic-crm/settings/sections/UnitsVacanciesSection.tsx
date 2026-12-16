import { Separator } from "@/components/ui/separator";

import { LabeledValuesInput } from "../tabs/LabeledValuesInput";
import { SettingsSection, SettingsSubheading } from "../tabs/SettingsSection";

/** Settings › Units & vacancies: unit types and vacancy closure reasons (S9.2) */
export const UnitsVacanciesSection = () => (
  <SettingsSection title="crm.settings.sections.units_vacancies">
    <SettingsSubheading title="crm.settings.clients.unit_types" />
    <LabeledValuesInput source="unitTypes" />
    <Separator />
    <SettingsSubheading title="crm.settings.candidates.closure_reasons" />
    <LabeledValuesInput source="closureReasons" />
  </SettingsSection>
);
