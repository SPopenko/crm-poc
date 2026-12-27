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
  const { shown, runSave, setHasEdits } = useShownStages();

  return (
    <SettingsSection title="crm.settings.sections.pipeline">
      <SettingsSubheading title="crm.pipelines.stages" />
      <p className="text-sm text-muted-foreground">
        {translate("crm.settings.pipeline.stages_help")}
      </p>
      {shown ? (
        <StageSettingsEditor
          // reset the draft whenever the shown stages change
          key={`${shown.signature}-${shown.revision}`}
          pipeline={shown.pipeline}
          stages={shown.stages}
          runSave={runSave}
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
