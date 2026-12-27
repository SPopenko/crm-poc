import { useQueryClient } from "@tanstack/react-query";
import { useGetList, useNotify } from "ra-core";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { Pipeline, PipelineStage } from "../types";
import {
  applySaveProgress,
  newSaveProgress,
  type SaveProgress,
} from "./saveProgress";

const ALL = { page: 1, perPage: 10000 };

/** What the editor is compared on; positions order stages, ids name them */
const toSignature = (pipeline: Pipeline | undefined, stages: PipelineStage[]) =>
  JSON.stringify([
    String(pipeline?.id ?? "new"),
    stages
      .map(({ id, name, kind, position }) => [String(id), name, kind, position])
      .sort(([a], [b]) => String(a).localeCompare(String(b))),
  ]);

/** The recruitment pipeline and its stages, as the stage editor shows them */
export interface ShownStages {
  pipeline?: Pipeline;
  stages: PipelineStage[];
  /** Changes when the draft must be rebuilt: the stages changed elsewhere */
  version: number;
}

/** The reads a stage save makes stale */
const STAGE_RESOURCES = [
  "pipelines",
  "pipeline_stages",
  "pipeline_stage_counts",
];

/**
 * Decides which stored stages the editor is built from, and runs its saves.
 * The editor is only built from successful reads. A save applies its writes to
 * the shown stages, so that reading them back changes nothing and a failed save
 * keeps the draft. A read that differs was changed elsewhere: the draft is
 * rebuilt, and dropped edits are announced.
 */
export const useShownStages = () => {
  const notify = useNotify();
  const queryClient = useQueryClient();
  const pipelinesQuery = useGetList<Pipeline>("pipelines", {
    pagination: ALL,
    sort: { field: "id", order: "ASC" },
  });
  const stagesQuery = useGetList<PipelineStage>("pipeline_stages", {
    pagination: ALL,
    sort: { field: "position", order: "ASC" },
  });
  const { data: pipelines } = pipelinesQuery;
  const pipeline = useMemo(
    () =>
      pipelines?.find((candidate) => candidate.is_default) ??
      pipelines?.find((candidate) => !candidate.archived_at) ??
      pipelines?.[0],
    [pipelines],
  );
  const stages = useMemo(
    () =>
      (stagesQuery.data ?? []).filter(
        (stage) => String(stage.pipeline_id) === String(pipeline?.id),
      ),
    [stagesQuery.data, pipeline],
  );

  const [shown, setShown] = useState<ShownStages>();
  const [isSaving, setIsSaving] = useState(false);
  // the state disables the editor; the ref also stops a second call at once
  const isRunning = useRef(false);
  const hasEdits = useRef(false);

  const queries = [pipelinesQuery, stagesQuery];
  const isRead = queries.every((query) => query.isSuccess);
  const isFresh =
    isRead && queries.every((query) => query.fetchStatus === "idle");
  const hasFailed = queries.some((query) => query.isError);

  useEffect(() => {
    if (isSaving || !(shown ? isFresh : isRead)) return;
    if (
      shown &&
      toSignature(shown.pipeline, shown.stages) ===
        toSignature(pipeline, stages)
    ) {
      return;
    }
    if (shown && hasEdits.current) {
      notify("crm.pipelines.reloaded", { type: "warning" });
    }
    hasEdits.current = false;
    setShown({ pipeline, stages, version: (shown?.version ?? 0) + 1 });
  }, [isSaving, isRead, isFresh, shown, pipeline, stages, notify]);

  /** Runs a save unless one is running or its result is still being read */
  const runSave = useCallback(
    async (write: (progress: SaveProgress) => Promise<void>) => {
      if (isRunning.current) return;
      isRunning.current = true;
      setIsSaving(true);
      const progress = newSaveProgress();
      try {
        await write(progress);
      } catch {
        // the editor has reported it
      } finally {
        setShown(
          (current) =>
            current && {
              ...current,
              pipeline: progress.pipeline ?? current.pipeline,
              stages: applySaveProgress(current.stages, progress),
            },
        );
        await Promise.all(
          STAGE_RESOURCES.map((resource) =>
            queryClient.invalidateQueries({ queryKey: [resource] }),
          ),
        );
        isRunning.current = false;
        setIsSaving(false);
      }
    },
    [queryClient],
  );

  const setHasEdits = useCallback((value: boolean) => {
    hasEdits.current = value;
  }, []);

  return {
    shown,
    /** The editor cannot be built: a read failed */
    isUnreadable: !shown && hasFailed,
    isSaving,
    runSave,
    setHasEdits,
  };
};
