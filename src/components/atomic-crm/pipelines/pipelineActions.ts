import type { Identifier } from "ra-core";

import type { CrmDataProvider } from "../providers/types";
import type { Pipeline, PipelineStage } from "../types";
import { type DraftStage, diffStages } from "./pipelineEditing";
import { newSaveProgress, type SaveProgress } from "./saveProgress";

export interface SavePipelineParams {
  /** Undefined for a new pipeline */
  pipeline?: Pipeline;
  name: string;
  originalStages: PipelineStage[];
  draftStages: DraftStage[];
  /** { [key of a removed stage]: key of the draft stage its applications move to } */
  pendingMoves: Record<string, string>;
  /** Filled as records are written, so that a failed save can be retried */
  progress?: SaveProgress;
}

/**
 * Writes the stage editor's draft: creates the pipeline if new, creates and
 * updates stages, then removes deleted stages - through replacePipelineStage
 * when their applications move elsewhere, so each move gets a history row.
 */
export const savePipeline = async (
  dataProvider: CrmDataProvider,
  {
    pipeline,
    name,
    originalStages,
    draftStages,
    pendingMoves,
    progress = newSaveProgress(),
  }: SavePipelineParams,
): Promise<Pipeline> => {
  const saved = pipeline
    ? name.trim() !== pipeline.name
      ? (
          await dataProvider.update<Pipeline>("pipelines", {
            id: pipeline.id,
            data: { name: name.trim() },
            previousData: pipeline,
          })
        ).data
      : pipeline
    : (
        await dataProvider.create<Pipeline>("pipelines", {
          data: { name: name.trim(), is_default: false },
        })
      ).data;
  progress.pipeline = saved;

  const { creates, updates, deletes } = diffStages(
    saved.id,
    originalStages,
    draftStages,
  );
  const idsByKey = new Map<string, Identifier>(
    draftStages
      .filter((stage) => stage.id != null)
      .map((stage) => [stage.key, stage.id as Identifier]),
  );
  for (const { key, data } of creates) {
    const { data: stage } = await dataProvider.create<PipelineStage>(
      "pipeline_stages",
      { data },
    );
    progress.created.set(key, stage);
    idsByKey.set(key, stage.id);
  }
  for (const { stage, data } of updates) {
    await dataProvider.update<PipelineStage>("pipeline_stages", {
      id: stage.id,
      data,
      previousData: stage,
    });
    progress.updated.set(String(stage.id), data);
  }
  for (const stage of deletes) {
    const targetKey = pendingMoves[String(stage.id)];
    const targetStageId =
      targetKey != null ? idsByKey.get(targetKey) : undefined;
    try {
      if (targetStageId != null) {
        await dataProvider.replacePipelineStage({
          stageId: stage.id,
          targetStageId,
        });
      } else {
        await dataProvider.delete<PipelineStage>("pipeline_stages", {
          id: stage.id,
          previousData: stage,
        });
      }
    } catch (error: unknown) {
      progress.refused = stage.id;
      throw error;
    }
    progress.deleted.add(String(stage.id));
  }
  return saved;
};
