import { LabeledValuesInput } from "../tabs/LabeledValuesInput";
import { SettingsSection, SettingsSubheading } from "../tabs/SettingsSection";

/** Settings › Tasks: task types; Interview is locked (S9.2) */
export const TasksSection = () => (
  <SettingsSection title="crm.settings.sections.tasks">
    <SettingsSubheading title="crm.settings.tasks.types" />
    <LabeledValuesInput source="taskTypes" />
  </SettingsSection>
);
