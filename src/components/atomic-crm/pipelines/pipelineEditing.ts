import type { Identifier } from "ra-core";

import type { PipelineStage, StageKind } from "../types";
import {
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
  }));

/**
 * The draft of the stored stages. A first setup that stopped half-way lacks the
 * fixed stages, which the editor cannot add: they are proposed again.
 */
export const toEditableStages = (stages: PipelineStage[]): DraftStage[] => {
  if (stages.length === 0) return newPipelineStages();
  const draft = toDraftStages(stages);
  const missing = newPipelineStages().filter(
    ({ kind }) =>
      (kind === "recommended" || kind === "declined") &&
      !draft.some((stage) => stage.kind === kind),
  );
  return [...draft, ...missing];
};

/**
 * Puts a stored stage missing from the draft back, after the stage stored
 * before it.
 */
export const restoreStage = (
  draft: DraftStage[],
  stages: PipelineStage[],
  id: Identifier,
): DraftStage[] => {
  const stored = toDraftStages(stages);
  const index = stored.findIndex((stage) => String(stage.id) === String(id));
  if (index === -1 || draft.some((stage) => String(stage.id) === String(id))) {
    return draft;
  }
  const before = stored.slice(0, index).map((stage) => String(stage.id));
  const at =
    draft.reduce(
      (last, stage, position) =>
        before.includes(String(stage.id)) ? position : last,
      -1,
    ) + 1;
  return [...draft.slice(0, at), stored[index], ...draft.slice(at)];
};

/** The rules of validatePipelineStages, plus a name on every stage */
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
    };
    const stored =
      stage.id != null ? originalById.get(String(stage.id)) : undefined;
    // a stage stored without a colour shows the default one: not an edit
    const saved = stored && {
      ...stored,
      color: stored.color ?? DEFAULT_STAGE_COLOR,
    };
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
      changes.updates.push({ stage: stored, data: changed });
    }
  });
  return changes;
};

export const hasStageChanges = ({ creates, updates, deletes }: StageChanges) =>
  creates.length + updates.length + deletes.length > 0;

/** Counts records per value of a field, keyed by the value as a string */
export const countBy = <T>(records: T[] | undefined, field: keyof T) =>
  (records ?? []).reduce<Record<string, number>>((counts, record) => {
    const key = String(record[field]);
    return { ...counts, [key]: (counts[key] ?? 0) + 1 };
  }, {});
