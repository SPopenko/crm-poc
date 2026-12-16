import { Separator } from "@/components/ui/separator";

import { LabeledValuesInput } from "./LabeledValuesInput";
import { ResetTabButton } from "./ResetTabButton";
import { SettingsSection, SettingsSubheading } from "./SettingsSection";

/** Owned by E01 (settings building blocks) */
export const CandidatesTab = () => (
  <SettingsSection
    title="crm.settings.sections.candidates"
    actions={
      <ResetTabButton
        keys={[
          "candidateStatuses",
          "candidateSources",
          "rejectionReasons",
          "closureReasons",
        ]}
      />
    }
  >
    <SettingsSubheading title="crm.settings.candidates.statuses" />
    <LabeledValuesInput source="candidateStatuses" withColor />
    <Separator />
    <SettingsSubheading title="crm.settings.candidates.sources" />
    <LabeledValuesInput source="candidateSources" />
    <Separator />
    <SettingsSubheading title="crm.settings.clients.rejection_reasons" />
    <LabeledValuesInput source="rejectionReasons" />
    <Separator />
    <SettingsSubheading title="crm.settings.candidates.closure_reasons" />
    <LabeledValuesInput source="closureReasons" />
  </SettingsSection>
);
