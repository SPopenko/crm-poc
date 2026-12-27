import { ArrowDown, ArrowUp, Lock, Plus, Trash2 } from "lucide-react";
import { useDataProvider, useGetList, useNotify, useTranslate } from "ra-core";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import type { CrmDataProvider } from "../providers/types";
import type { Pipeline, PipelineStage, StageKind } from "../types";
import { MoveApplicationsDialog } from "./MoveApplicationsDialog";
import { savePipeline } from "./pipelineActions";
import {
  DEFAULT_STAGE_COLOR,
  type DraftStage,
  diffStages,
  hasStageChanges,
  moveItem,
  newDraftKey,
  restoreStage,
  toEditableStages,
  validateDraftStages,
} from "./pipelineEditing";
import {
  type SaveProgress,
  withSavedIds,
  withSavedTargets,
} from "./saveProgress";
import {
  isDeclinedKind,
  isRecommendedKind,
  STAGE_KIND_DEFINITIONS,
} from "./stageKinds";

/** What the settings page needs to save, reset and validate the stages with the rest of the form */
export interface StageEditorHandle {
  isDirty: boolean;
  hasErrors: boolean;
  isSaving: boolean;
  save: () => Promise<void>;
  reset: () => void;
}

/** Kinds an admin can give to a free stage; the other kinds belong to fixed stages */
const FREE_KINDS: StageKind[] = ["in_progress", "interview"];

const DEFAULT_PIPELINE_NAME = "Recruitment pipeline";

/** The editor sits inside the settings form: Enter must not submit it */
const preventSubmit = (event: KeyboardEvent) => {
  if (event.key === "Enter") event.preventDefault();
};

/** Applied (first), Recommended and Declined cannot be moved, re-kinded or deleted (D10) */
const isFixedDraft = (stage: DraftStage, index: number) =>
  index === 0 || isRecommendedKind(stage.kind) || isDeclinedKind(stage.kind);

export interface StageSettingsEditorProps {
  /** The one recruitment pipeline; undefined until it exists */
  pipeline?: Pipeline;
  stages: PipelineStage[];
  /** Runs the writes of a save, ignoring a save made while one is running */
  runSave: (write: (progress: SaveProgress) => Promise<void>) => Promise<void>;
  /** A save is running or its result is being read: nothing can be edited */
  isSaving: boolean;
  /** Told whether the draft holds edits a reload would drop */
  onEdits: (hasEdits: boolean) => void;
  /** Called on every render with the current handle, and with null on unmount */
  onHandle: (handle: StageEditorHandle | null) => void;
}

/**
 * Stage editor of Settings › Pipeline: name, kind (In progress or Interview),
 * reorder, add and delete stages of the one recruitment pipeline. Saving is
 * driven by the settings page, so one Save covers stages and shared lists.
 * A failed save keeps the draft; change its `key` to rebuild it from `stages`.
 */
export const StageSettingsEditor = ({
  pipeline,
  stages,
  runSave,
  isSaving,
  onEdits,
  onHandle,
}: StageSettingsEditorProps) => {
  const translate = useTranslate();
  const notify = useNotify();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const initialDraft = () => toEditableStages(stages);
  const [untouchedDraft] = useState<DraftStage[]>(initialDraft);
  const [draft, setDraft] = useState<DraftStage[]>(untouchedDraft);
  const [pendingMoves, setPendingMoves] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<DraftStage | null>(null);
  const [showErrors, setShowErrors] = useState(false);

  const stageIds = stages.map((stage) => stage.id).join(",");
  // counted in the database: one row per stage, however many applications
  const { data: stageCounts } = useGetList<{ id: number; nb: number }>(
    "pipeline_stage_counts",
    {
      filter: { "id@in": `(${stageIds})` },
      pagination: { page: 1, perPage: 100 },
      sort: { field: "id", order: "ASC" },
    },
    { enabled: stageIds.length > 0 },
  );
  const countsByStage = useMemo(
    () =>
      Object.fromEntries(
        (stageCounts ?? []).map(({ id, nb }) => [String(id), nb]),
      ) as Record<string, number>,
    [stageCounts],
  );
  /** Candidates in a stage, including those already set to move into it */
  const countFor = (stage: DraftStage) =>
    (countsByStage[stage.key] ?? 0) +
    Object.entries(pendingMoves)
      .filter(([, target]) => target === stage.key)
      .reduce((sum, [source]) => sum + (countsByStage[source] ?? 0), 0);

  const errors = validateDraftStages(draft);
  const isDirty =
    !pipeline || hasStageChanges(diffStages(pipeline.id, stages, draft));

  const hasEdits = pipeline ? isDirty : draft !== untouchedDraft;
  useEffect(() => onEdits(hasEdits), [hasEdits, onEdits]);

  const removeStage = (stage: DraftStage, targetKey?: string) => {
    setDraft(draft.filter((other) => other.key !== stage.key));
    setPendingMoves(
      Object.fromEntries(
        [
          ...Object.entries(pendingMoves).map(([source, target]) => [
            source,
            target === stage.key ? targetKey : target,
          ]),
          [stage.key, targetKey],
        ].filter(([, target]) => target != null),
      ),
    );
  };

  const save = async () => {
    setShowErrors(true);
    if (errors.length > 0) return;
    await runSave(async (progress) => {
      try {
        await savePipeline(dataProvider, {
          pipeline,
          name: pipeline?.name ?? DEFAULT_PIPELINE_NAME,
          originalStages: stages,
          draftStages: draft,
          pendingMoves,
          progress,
        });
        setDraft(withSavedIds(draft, progress));
        setPendingMoves({});
        setShowErrors(false);
        notify("crm.pipelines.saved");
      } catch (error: unknown) {
        keepDraft(progress);
        notify(
          error instanceof Error ? error.message : "ra.notification.http_error",
          { type: "error" },
        );
        throw error;
      }
    });
  };

  /**
   * After a failed save: the draft stays for a retry, except that a stage
   * whose removal failed is still stored, so it is listed again.
   */
  const keepDraft = (progress: SaveProgress) => {
    const saved = withSavedIds(draft, progress);
    const moves = withSavedTargets(pendingMoves, progress);
    const { refused } = progress;
    if (refused == null) {
      setDraft(saved);
      setPendingMoves(moves);
      return;
    }
    const { [String(refused)]: _, ...otherMoves } = moves;
    setDraft(restoreStage(saved, stages, refused));
    setPendingMoves(otherMoves);
  };

  const reset = () => {
    setDraft(initialDraft());
    setPendingMoves({});
    setShowErrors(false);
  };

  // The handle only changes with the flags, so the page re-renders when they flip, not on every edit
  const actions = useRef({ save, reset });
  actions.current = { save, reset };
  const hasErrors = errors.length > 0;
  const handle = useMemo<StageEditorHandle>(
    () => ({
      isDirty,
      hasErrors,
      isSaving,
      save: () => actions.current.save(),
      reset: () => actions.current.reset(),
    }),
    [isDirty, hasErrors, isSaving],
  );
  useEffect(() => {
    onHandle(handle);
  }, [handle, onHandle]);
  useEffect(() => () => onHandle(null), [onHandle]);

  const insertIndex = draft.findIndex(
    (stage, index) => index > 0 && isFixedDraft(stage, index),
  );

  return (
    <fieldset disabled={isSaving} className="space-y-4">
      <ol className="space-y-2" aria-label={translate("crm.pipelines.stages")}>
        {draft.map((stage, index) => {
          const fixed = isFixedDraft(stage, index);
          const KindIcon = STAGE_KIND_DEFINITIONS[stage.kind].icon;
          const canMoveUp =
            !fixed && index > 0 && !isFixedDraft(draft[index - 1], index - 1);
          const canMoveDown =
            !fixed &&
            index < draft.length - 1 &&
            !isFixedDraft(draft[index + 1], index + 1);
          return (
            <li
              key={stage.key}
              className="flex flex-wrap items-center gap-2 rounded-md border p-2"
            >
              <Input
                className="w-48 flex-1"
                aria-label={translate("crm.pipelines.fields.stage_name", {
                  position: index + 1,
                })}
                value={stage.name}
                onChange={(event) =>
                  setDraft(
                    draft.map((other) =>
                      other.key === stage.key
                        ? { ...other, name: event.target.value }
                        : other,
                    ),
                  )
                }
                onKeyDown={preventSubmit}
              />
              {fixed ? (
                <span className="flex w-36 items-center gap-1 text-sm text-muted-foreground">
                  <Lock className="h-3.5 w-3.5" aria-hidden />
                  {translate(STAGE_KIND_DEFINITIONS[stage.kind].label)}
                </span>
              ) : (
                <>
                  <KindIcon className="h-4 w-4 text-muted-foreground" />
                  <select
                    aria-label={translate("crm.pipelines.fields.kind", {
                      name: stage.name,
                    })}
                    className="w-32 rounded-md border bg-background px-2 py-1 text-sm"
                    value={stage.kind}
                    onChange={(event) =>
                      setDraft(
                        draft.map((other) =>
                          other.key === stage.key
                            ? {
                                ...other,
                                kind: event.target.value as StageKind,
                              }
                            : other,
                        ),
                      )
                    }
                  >
                    {FREE_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {translate(STAGE_KIND_DEFINITIONS[kind].label)}
                      </option>
                    ))}
                  </select>
                </>
              )}
              <span className="ml-auto flex items-center gap-1">
                {countFor(stage) > 0 ? (
                  <span className="text-xs text-muted-foreground">
                    {translate("crm.pipelines.applications_count", {
                      smart_count: countFor(stage),
                    })}
                  </span>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={translate("crm.pipelines.action.move_up", {
                    name: stage.name,
                  })}
                  disabled={!canMoveUp}
                  onClick={() => setDraft(moveItem(draft, index, index - 1))}
                >
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={translate("crm.pipelines.action.move_down", {
                    name: stage.name,
                  })}
                  disabled={!canMoveDown}
                  onClick={() => setDraft(moveItem(draft, index, index + 1))}
                >
                  <ArrowDown className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={translate("crm.pipelines.action.delete_stage", {
                    name: stage.name,
                  })}
                  disabled={fixed}
                  onClick={() =>
                    countFor(stage) > 0
                      ? setDeleting(stage)
                      : removeStage(stage)
                  }
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </span>
            </li>
          );
        })}
      </ol>

      <Button
        type="button"
        variant="outline"
        onClick={() => {
          const stage: DraftStage = {
            key: newDraftKey(),
            name: "",
            kind: "in_progress",
            color: DEFAULT_STAGE_COLOR,
          };
          const at = insertIndex === -1 ? draft.length : insertIndex;
          setDraft([...draft.slice(0, at), stage, ...draft.slice(at)]);
        }}
      >
        <Plus className="h-4 w-4 mr-1" />
        {translate("crm.pipelines.action.add_stage")}
      </Button>

      {showErrors && errors.length > 0 ? (
        <ul role="alert" className="space-y-1 text-sm text-destructive">
          {errors.map((error) => (
            <li key={error.message}>{translate(error.message)}</li>
          ))}
        </ul>
      ) : null}

      {deleting ? (
        <MoveApplicationsDialog
          stage={deleting}
          count={countFor(deleting)}
          targets={draft.filter(
            (stage) =>
              stage.key !== deleting.key && !isDeclinedKind(stage.kind),
          )}
          onCancel={() => setDeleting(null)}
          onConfirm={(targetKey) => {
            removeStage(deleting, targetKey);
            setDeleting(null);
          }}
        />
      ) : null}
    </fieldset>
  );
};
