import type { Identifier } from "ra-core";

import type { Pipeline, PipelineStage } from "../types";
import type { DraftStage } from "./pipelineEditing";

/** What a save has written so far, whether or not it went through */
export interface SaveProgress {
  pipeline?: Pipeline;
  /** By draft stage key */
  created: Map<string, PipelineStage>;
  updated: Map<string, Partial<PipelineStage>>;
  /** Ids of the removed stages */
  deleted: Set<string>;
  /** The stage whose removal failed */
  refused?: Identifier;
}

export const newSaveProgress = (): SaveProgress => ({
  created: new Map(),
  updated: new Map(),
  deleted: new Set(),
});

/** The stored stages once these writes are made, without reading them again */
export const applySaveProgress = (
  stages: PipelineStage[],
  { created, updated, deleted }: SaveProgress,
): PipelineStage[] =>
  [
    ...stages
      .filter((stage) => !deleted.has(String(stage.id)))
      .map((stage) => ({ ...stage, ...updated.get(String(stage.id)) })),
    ...created.values(),
  ].sort((a, b) => a.position - b.position);

/** Gives the draft stages this save created their stored id */
export const withSavedIds = (
  draft: DraftStage[],
  { created }: SaveProgress,
): DraftStage[] =>
  draft.map((stage) => {
    const saved = created.get(stage.key);
    return saved ? { ...stage, id: saved.id, key: String(saved.id) } : stage;
  });

/** The same for the stages that candidates are set to move into */
export const withSavedTargets = (
  pendingMoves: Record<string, string>,
  { created }: SaveProgress,
): Record<string, string> =>
  Object.fromEntries(
    Object.entries(pendingMoves).map(([source, target]) => [
      source,
      String(created.get(target)?.id ?? target),
    ]),
  );
