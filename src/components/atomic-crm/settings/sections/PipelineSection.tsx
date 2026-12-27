import { useTranslate } from "ra-core";
import { useContext } from "react";

import {
  StageSettingsEditor,
  type StageEditorHandle,
} from "../../pipelines/StageSettingsEditor";
import { useShownStages } from "../../pipelines/useShownStages";
import { LabeledValuesInput } from "../tabs/LabeledValuesInput";
import { SettingsSection, SettingsSubheading } from "../tabs/SettingsSection";
import { StageEditorContext } from "../stageEditorContext";

/** Settings › Pipeline: the one recruitment pipeline's stages and the decline reasons (S9.1) */
export const PipelineSection = () => {
  const translate = useTranslate();
  const register = useContext(StageEditorContext);
  const { shown, isUnreadable, isSaving, runSave, setHasEdits } =
    useShownStages();

  return (
    <SettingsSection title="crm.settings.sections.pipeline">
      <SettingsSubheading title="crm.pipelines.stages" />
      <p className="text-sm text-muted-foreground">
        {translate("crm.settings.pipeline.stages_help")}
      </p>
      {isUnreadable ? (
        <p role="alert" className="text-sm text-destructive">
          {translate("ra.notification.http_error")}
        </p>
      ) : null}
      {shown ? (
        <StageSettingsEditor
          // rebuild the draft when the stages changed elsewhere
          key={shown.version}
          pipeline={shown.pipeline}
          stages={shown.stages}
          runSave={runSave}
          isSaving={isSaving}
          onEdits={setHasEdits}
          onHandle={register as (handle: StageEditorHandle | null) => void}
        />
      ) : null}
      <SettingsSubheading title="crm.settings.pipeline.decline_reasons" />
      <p className="text-sm text-muted-foreground">
        {translate("crm.settings.pipeline.decline_reasons_help")}
      </p>
      <LabeledValuesInput source="rejectionReasons" />
    </SettingsSection>
  );
};
