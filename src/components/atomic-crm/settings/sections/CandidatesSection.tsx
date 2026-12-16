import { Separator } from "@/components/ui/separator";

import { LabeledValuesInput } from "../tabs/LabeledValuesInput";
import { SettingsSection, SettingsSubheading } from "../tabs/SettingsSection";

/** Settings › Candidates: candidate statuses and sources (S9.2) */
export const CandidatesSection = () => (
  <SettingsSection title="crm.settings.sections.candidates">
    <SettingsSubheading title="crm.settings.candidates.statuses" />
    <LabeledValuesInput source="candidateStatuses" withColor />
    <Separator />
    <SettingsSubheading title="crm.settings.candidates.sources" />
    <LabeledValuesInput source="candidateSources" />
  </SettingsSection>
);
