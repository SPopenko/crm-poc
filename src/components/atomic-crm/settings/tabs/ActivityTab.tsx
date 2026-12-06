import { Separator } from "@/components/ui/separator";

import { LabeledValuesInput } from "./LabeledValuesInput";
import { SettingsSection, SettingsSubheading } from "./SettingsSection";

/** Owned by E01 (settings building blocks) */
export const ActivityTab = () => (
  <SettingsSection title="crm.settings.sections.activity">
    <SettingsSubheading title="crm.settings.activity.note_types" />
    <LabeledValuesInput source="noteTypes" />
    <Separator />
    <SettingsSubheading title="crm.settings.tasks.types" />
    <LabeledValuesInput source="taskTypes" />
  </SettingsSection>
);
