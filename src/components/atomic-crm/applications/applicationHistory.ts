import { isDeclinedKind, isInProgressKind } from "../pipelines/stageKinds";
import type { Identifier } from "ra-core";

import type { ApplicationStageChange, PipelineStage } from "../types";

const sameId = (
  a: Identifier | null | undefined,
  b: Identifier | null | undefined,
) => a != null && b != null && String(a) === String(b);

/** Stage moves, oldest first (ties broken by id, i.e. insertion order) */
export const sortStageChanges = (
  changes: ApplicationStageChange[],
): ApplicationStageChange[] =>
  [...changes].sort(
    (a, b) =>
      new Date(a.changed_at).getTime() - new Date(b.changed_at).getTime() ||
      Number(a.id) - Number(b.id),
  );

/**
 * Where "Reopen" sends a rejected application: the stage it was in before
 * entering its current (rejected) stage, else the pipeline's first active stage.
 */
export const findReopenStageId = ({
  changes,
  currentStageId,
  stages,
}: {
  changes: ApplicationStageChange[];
  currentStageId: Identifier;
  stages: PipelineStage[];
}): Identifier | undefined => {
  const lastEntry = sortStageChanges(changes)
    .reverse()
    .find((change) => sameId(change.to_stage_id, currentStageId));
  const previous = stages.find(
    (stage) =>
      sameId(stage.id, lastEntry?.from_stage_id) && !isDeclinedKind(stage.kind),
  );
  if (previous) return previous.id;
  return [...stages]
    .filter((stage) => isInProgressKind(stage.kind))
    .sort((a, b) => a.position - b.position)[0]?.id;
};

/**
 * The stage an "advance" interview outcome offers: the next stage by position
 * that is neither rejected nor the current one.
 */
export const findNextStage = (
  stages: PipelineStage[],
  currentStageId: Identifier,
): PipelineStage | undefined => {
  const ordered = [...stages].sort((a, b) => a.position - b.position);
  const current = ordered.find((stage) => sameId(stage.id, currentStageId));
  if (!current) return undefined;
  return ordered.find(
    (stage) => stage.position > current.position && !isDeclinedKind(stage.kind),
  );
};
