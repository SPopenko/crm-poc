import type { Identifier } from "ra-core";

import type { PipelineStage, StageKind } from "../types";
import {
  isDeclinedKind,
  isRecommendedKind,
  type PipelineValidationError,
  validatePipelineStages,
} from "./stageKinds";

/** A stage as edited in the stage editor; position is its index in the list */
export interface DraftStage {
  /** Stable key for React and for pending moves; the id for saved stages */
  key: string;
  /** Set for stages that exist in the database */
  id?: Identifier;
  name: string;
  kind: StageKind;
  color: string;
  sla_days: number | null;
}

export const DEFAULT_STAGE_COLOR = "#64748b";

let draftKeyCounter = 0;
export const newDraftKey = () => `new-${++draftKeyCounter}`;

export const toDraftStages = (stages: PipelineStage[]): DraftStage[] =>
  [...stages]
    .sort((a, b) => a.position - b.position)
    .map((stage) => ({
      key: String(stage.id),
      id: stage.id,
      name: stage.name,
      kind: stage.kind,
      color: stage.color ?? DEFAULT_STAGE_COLOR,
      sla_days: stage.sla_days ?? null,
    }));

/** Stages the recruitment pipeline starts with: a valid pipeline the admin then edits */
export const newPipelineStages = (): DraftStage[] =>
  (
    [
      ["Applied", "in_progress", "#64748b"],
      ["Screening", "in_progress", "#0ea5e9"],
      ["Interview", "interview", "#8b5cf6"],
      ["Recommended", "recommended", "#16a34a"],
      ["Declined", "declined", "#dc2626"],
    ] as const
  ).map(([name, kind, color]) => ({
    key: newDraftKey(),
    name,
    kind,
    color,
    sla_days: null,
  }));

/** Rules 1-2 of pipelines.md, plus a name on every stage */
export const validateDraftStages = (
  stages: DraftStage[],
): PipelineValidationError[] => {
  const errors = validatePipelineStages(
    stages.map((stage, position) => ({ kind: stage.kind, position })),
  );
  if (stages.some((stage) => !stage.name.trim())) {
    errors.push({ message: "crm.pipelines.validation.stage_name" });
  }
  return errors;
};

/** Returns a copy of the list with the item at `from` moved to `to` */
export const moveItem = <T>(items: T[], from: number, to: number): T[] => {
  if (to < 0 || to >= items.length || from === to) return items;
  const result = [...items];
  const [item] = result.splice(from, 1);
  result.splice(to, 0, item);
  return result;
};

export interface StageChanges {
  creates: Array<{ key: string; data: Omit<PipelineStage, "id"> }>;
  updates: Array<{
    stage: PipelineStage;
    data: Partial<Omit<PipelineStage, "id">>;
  }>;
  /** Saved stages removed from the draft */
  deletes: PipelineStage[];
}

/** What to write so the saved stages match the draft */
export const diffStages = (
  pipelineId: Identifier,
  original: PipelineStage[],
  draft: DraftStage[],
): StageChanges => {
  const draftIds = new Set(
    draft.filter((stage) => stage.id != null).map((stage) => String(stage.id)),
  );
  const originalById = new Map(
    original.map((stage) => [String(stage.id), stage]),
  );
  const changes: StageChanges = {
    creates: [],
    updates: [],
    deletes: original.filter((stage) => !draftIds.has(String(stage.id))),
  };
  draft.forEach((stage, position) => {
    const data = {
      pipeline_id: pipelineId,
      name: stage.name.trim(),
      kind: stage.kind,
      position,
      color: stage.color,
      sla_days: stage.sla_days,
    };
    const saved =
      stage.id != null ? originalById.get(String(stage.id)) : undefined;
    if (!saved) {
      changes.creates.push({ key: stage.key, data });
      return;
    }
    const changed = Object.fromEntries(
      Object.entries(data).filter(
        ([field, value]) =>
          field !== "pipeline_id" &&
          (saved[field as keyof PipelineStage] ?? null) !== value,
      ),
    );
    if (Object.keys(changed).length > 0) {
      changes.updates.push({ stage: saved, data: changed });
    }
  });
  return changes;
};

export const hasStageChanges = ({ creates, updates, deletes }: StageChanges) =>
  creates.length + updates.length + deletes.length > 0;

type MappableStage = Pick<PipelineStage, "id" | "kind" | "position">;

/**
 * Prefills the stage mapping dialog (pipelines.md, "Changing a job's
 * pipeline"): each current stage maps to the stage of the new pipeline with
 * the same kind - the n-th stage of a kind maps to the n-th of that kind, or
 * the last one when the new pipeline has fewer - and, when no stage shares its
 * kind, to the stage at the same position among the new pipeline's open
 * stages (neither placed nor rejected, which need their own data), the last
 * one when the new pipeline is shorter.
 */
export const prefillStageMapping = (
  fromStages: MappableStage[],
  toStages: MappableStage[],
): Record<string, Identifier> => {
  const byPosition = <T extends MappableStage>(stages: T[]) =>
    [...stages].sort((a, b) => a.position - b.position);
  const from = byPosition(fromStages);
  const to = byPosition(toStages);
  const open = to.filter(
    (stage) => !isRecommendedKind(stage.kind) && !isDeclinedKind(stage.kind),
  );
  const fallback = open.length > 0 ? open : to;
  if (to.length === 0) return {};
  return Object.fromEntries(
    from.map((stage, index) => {
      const sameKindFrom = from.filter((other) => other.kind === stage.kind);
      const sameKindTo = to.filter((other) => other.kind === stage.kind);
      const target =
        sameKindTo.length > 0
          ? sameKindTo[
              Math.min(sameKindFrom.indexOf(stage), sameKindTo.length - 1)
            ]
          : fallback[Math.min(index, fallback.length - 1)];
      return [String(stage.id), target.id];
    }),
  );
};

/** Counts records per value of a field, keyed by the value as a string */
export const countBy = <T>(records: T[] | undefined, field: keyof T) =>
  (records ?? []).reduce<Record<string, number>>((counts, record) => {
    const key = String(record[field]);
    return { ...counts, [key]: (counts[key] ?? 0) + 1 };
  }, {});
