import { useGetList, useTranslate } from "ra-core";
import { useContext, useMemo } from "react";

import {
  StageSettingsEditor,
  type StageEditorHandle,
} from "../../pipelines/StageSettingsEditor";
import type { Pipeline, PipelineStage } from "../../types";
import { LabeledValuesInput } from "../tabs/LabeledValuesInput";
import { SettingsSection, SettingsSubheading } from "../tabs/SettingsSection";
import { StageEditorContext } from "../stageEditorContext";

const ALL = { page: 1, perPage: 10000 };

/** Settings › Pipeline: the one recruitment pipeline's stages and the decline reasons (S9.1) */
export const PipelineSection = () => {
  const translate = useTranslate();
  const register = useContext(StageEditorContext);
  const { data: pipelines, isPending: isPipelinePending } =
    useGetList<Pipeline>("pipelines", {
      pagination: ALL,
      sort: { field: "id", order: "ASC" },
    });
  const { data: stages, isPending: isStagesPending } =
    useGetList<PipelineStage>("pipeline_stages", {
      pagination: ALL,
      sort: { field: "position", order: "ASC" },
    });
  const pipeline = useMemo(
    () =>
      pipelines?.find((candidate) => candidate.is_default) ??
      pipelines?.find((candidate) => !candidate.archived_at) ??
      pipelines?.[0],
    [pipelines],
  );
  const pipelineStages = useMemo(
    () =>
      (stages ?? []).filter(
        (stage) => String(stage.pipeline_id) === String(pipeline?.id),
      ),
    [stages, pipeline],
  );

  return (
    <SettingsSection title="crm.settings.sections.pipeline">
      <SettingsSubheading title="crm.pipelines.stages" />
      <p className="text-sm text-muted-foreground">
        {translate("crm.settings.pipeline.stages_help")}
      </p>
      {isPipelinePending || isStagesPending ? null : (
        <StageSettingsEditor
          // reset the draft whenever the saved stages change
          key={`${pipeline?.id ?? "new"}-${JSON.stringify(
            pipelineStages.map(({ id, name, kind, position }) => [
              id,
              name,
              kind,
              position,
            ]),
          )}`}
          pipeline={pipeline}
          stages={pipelineStages}
          onHandle={register as (handle: StageEditorHandle | null) => void}
        />
      )}
      <SettingsSubheading title="crm.settings.pipeline.decline_reasons" />
      <p className="text-sm text-muted-foreground">
        {translate("crm.settings.pipeline.decline_reasons_help")}
      </p>
      <LabeledValuesInput source="rejectionReasons" />
    </SettingsSection>
  );
};
