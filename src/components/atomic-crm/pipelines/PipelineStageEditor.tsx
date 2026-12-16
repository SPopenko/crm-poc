import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import {
  useDataProvider,
  useGetList,
  useNotify,
  useRefresh,
  useTranslate,
} from "ra-core";
import { useMemo, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import type { CrmDataProvider } from "../providers/types";
import type { Application, Pipeline, PipelineStage, StageKind } from "../types";
import { MoveApplicationsDialog } from "./MoveApplicationsDialog";
import { savePipeline } from "./pipelineActions";
import {
  countBy,
  DEFAULT_STAGE_COLOR,
  type DraftStage,
  diffStages,
  hasStageChanges,
  moveItem,
  newDraftKey,
  newPipelineStages,
  toDraftStages,
  validateDraftStages,
} from "./pipelineEditing";
import { PipelinePreview } from "./PipelinePreview";
import { STAGE_KINDS, STAGE_KIND_DEFINITIONS } from "./stageKinds";

export interface PipelineStageEditorProps {
  /** Undefined when creating a pipeline */
  pipeline?: Pipeline;
  stages: PipelineStage[];
  onSaved: (pipeline: Pipeline) => void;
}

/** The editor sits inside the settings form: Enter must not submit it */
const preventSubmit = (event: KeyboardEvent) => {
  if (event.key === "Enter") event.preventDefault();
};

/**
 * Stage editor of Settings › Pipelines (pipelines.md): reorder, rename,
 * change kind, colour and SLA, add and delete stages, with a live preview of
 * the board and validation of rules 1-2. Edits stay local until "Save
 * pipeline". Render it with a `key` per pipeline so it resets on switch.
 */
export const PipelineStageEditor = ({
  pipeline,
  stages,
  onSaved,
}: PipelineStageEditorProps) => {
  const translate = useTranslate();
  const notify = useNotify();
  const refresh = useRefresh();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const [name, setName] = useState(pipeline?.name ?? "");
  const [draft, setDraft] = useState<DraftStage[]>(() =>
    pipeline ? toDraftStages(stages) : newPipelineStages(),
  );
  const [pendingMoves, setPendingMoves] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<DraftStage | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const stageIds = stages.map((stage) => stage.id).join(",");
  const { data: applications } = useGetList<Application>(
    "applications",
    {
      filter: { "stage_id@in": `(${stageIds})` },
      pagination: { page: 1, perPage: 10000 },
    },
    { enabled: stageIds.length > 0 },
  );
  const countsByStage = useMemo(
    () => countBy(applications, "stage_id"),
    [applications],
  );
  /** Applications in a stage, including those already set to move into it */
  const countFor = (stage: DraftStage) =>
    (countsByStage[stage.key] ?? 0) +
    Object.entries(pendingMoves)
      .filter(([, target]) => target === stage.key)
      .reduce((sum, [source]) => sum + (countsByStage[source] ?? 0), 0);

  const errors = validateDraftStages(draft);
  const isDirty =
    !pipeline ||
    name.trim() !== pipeline.name ||
    hasStageChanges(diffStages(pipeline.id, stages, draft));
  const canSave = errors.length === 0 && !!name.trim() && isDirty && !isSaving;

  const updateStage = (key: string, data: Partial<DraftStage>) =>
    setDraft(
      draft.map((stage) => (stage.key === key ? { ...stage, ...data } : stage)),
    );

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

  const requestRemove = (stage: DraftStage) => {
    if (countFor(stage) > 0) {
      setDeleting(stage);
    } else {
      removeStage(stage);
    }
  };

  const save = async () => {
    setIsSaving(true);
    try {
      const saved = await savePipeline(dataProvider, {
        pipeline,
        name,
        originalStages: stages,
        draftStages: draft,
        pendingMoves,
      });
      notify("crm.pipelines.saved");
      refresh();
      onSaved(saved);
    } catch (error: unknown) {
      notify(
        error instanceof Error ? error.message : "ra.notification.http_error",
        { type: "error" },
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <label className="block space-y-1 text-sm">
        <span className="font-medium">
          {translate("crm.pipelines.fields.name")}
        </span>
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={preventSubmit}
        />
      </label>

      <ol className="space-y-2" aria-label={translate("crm.pipelines.stages")}>
        {draft.map((stage, index) => {
          const KindIcon = STAGE_KIND_DEFINITIONS[stage.kind].icon;
          return (
            <li
              key={stage.key}
              draggable
              onDragStart={() => setDragIndex(index)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => {
                if (dragIndex != null) {
                  setDraft(moveItem(draft, dragIndex, index));
                }
                setDragIndex(null);
              }}
              className="flex flex-wrap items-center gap-2 rounded-md border p-2"
            >
              <GripVertical className="h-4 w-4 cursor-grab text-muted-foreground" />
              <Input
                className="w-36"
                aria-label={translate("crm.pipelines.fields.stage_name", {
                  position: index + 1,
                })}
                value={stage.name}
                onChange={(event) =>
                  updateStage(stage.key, { name: event.target.value })
                }
                onKeyDown={preventSubmit}
              />
              <KindIcon className="h-4 w-4 text-muted-foreground" />
              <select
                aria-label={translate("crm.pipelines.fields.kind", {
                  name: stage.name,
                })}
                className="rounded-md border bg-background px-2 py-1 text-sm"
                value={stage.kind}
                onChange={(event) =>
                  updateStage(stage.key, {
                    kind: event.target.value as StageKind,
                  })
                }
              >
                {STAGE_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {translate(STAGE_KIND_DEFINITIONS[kind].label)}
                  </option>
                ))}
              </select>
              <input
                type="color"
                aria-label={translate("crm.pipelines.fields.color", {
                  name: stage.name,
                })}
                className="h-8 w-8 cursor-pointer rounded border"
                value={stage.color}
                onChange={(event) =>
                  updateStage(stage.key, { color: event.target.value })
                }
              />
              <Input
                type="number"
                min={0}
                className="w-16"
                placeholder={translate("crm.pipelines.fields.sla_days")}
                aria-label={translate("crm.pipelines.fields.sla_days_of", {
                  name: stage.name,
                })}
                value={stage.sla_days ?? ""}
                onChange={(event) =>
                  updateStage(stage.key, {
                    sla_days:
                      event.target.value === ""
                        ? null
                        : Math.max(0, Number(event.target.value)),
                  })
                }
                onKeyDown={preventSubmit}
              />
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
                  disabled={index === 0}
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
                  disabled={index === draft.length - 1}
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
                  onClick={() => requestRemove(stage)}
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
        onClick={() =>
          setDraft([
            ...draft,
            {
              key: newDraftKey(),
              name: "",
              kind: "in_progress",
              color: DEFAULT_STAGE_COLOR,
              sla_days: null,
            },
          ])
        }
      >
        <Plus className="h-4 w-4 mr-1" />
        {translate("crm.pipelines.action.add_stage")}
      </Button>

      <PipelinePreview stages={draft} />

      {errors.length > 0 ? (
        <ul role="alert" className="space-y-1 text-sm text-destructive">
          {errors.map((error) => (
            <li key={error.message}>{translate(error.message)}</li>
          ))}
        </ul>
      ) : null}

      <div className="flex justify-end">
        <Button type="button" onClick={save} disabled={!canSave}>
          <Save className="h-4 w-4 mr-1" />
          {translate("crm.pipelines.action.save")}
        </Button>
      </div>

      {deleting ? (
        <MoveApplicationsDialog
          stage={deleting}
          count={countFor(deleting)}
          targets={draft.filter((stage) => stage.key !== deleting.key)}
          onCancel={() => setDeleting(null)}
          onConfirm={(targetKey) => {
            removeStage(deleting, targetKey);
            setDeleting(null);
          }}
        />
      ) : null}
    </div>
  );
};
