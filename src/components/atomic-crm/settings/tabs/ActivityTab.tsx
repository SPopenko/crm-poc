import { Separator } from "@/components/ui/separator";

import { LabeledValuesInput } from "./LabeledValuesInput";
import { ResetTabButton } from "./ResetTabButton";
import { SettingsSection, SettingsSubheading } from "./SettingsSection";

/** Owned by E01 (settings building blocks) */
export const ActivityTab = () => (
  <SettingsSection
    title="crm.settings.sections.activity"
    actions={<ResetTabButton keys={["noteTypes", "taskTypes"]} />}
  >
    <SettingsSubheading title="crm.settings.activity.note_types" />
    <LabeledValuesInput source="noteTypes" />
    <Separator />
    <SettingsSubheading title="crm.settings.activity.task_types" />
    <LabeledValuesInput source="taskTypes" />
  </SettingsSection>
);
