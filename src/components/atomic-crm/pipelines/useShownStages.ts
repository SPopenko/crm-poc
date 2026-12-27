import { useQueryClient } from "@tanstack/react-query";
import { useGetList, useNotify } from "ra-core";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { Pipeline, PipelineStage } from "../types";

const ALL = { page: 1, perPage: 10000 };

/** The recruitment pipeline and its stages, as the stage editor shows them */
export interface ShownStages {
  pipeline?: Pipeline;
  stages: PipelineStage[];
  signature: string;
  /** Changes to rebuild the draft even when the stored stages did not */
  revision: number;
}

/**
 * Decides which stored stages the editor is built from, and runs its saves.
 * The stages are not replaced during a save, nor by a read that failed. After a
 * failed save the draft is rebuilt once they are read again; a change made
 * elsewhere that drops unsaved edits is announced.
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
  const signature = JSON.stringify([
    pipeline?.id ?? "new",
    stages.map(({ id, name, kind, position }) => [id, name, kind, position]),
  ]);

  const [shown, setShown] = useState<ShownStages>();
  const [savesDone, setSavesDone] = useState(0);
  const isSaving = useRef(false);
  const isOwnWrite = useRef(false);
  const mustRebuild = useRef(false);
  const hasEdits = useRef(false);

  const isLoaded = !pipelinesQuery.isPending && !stagesQuery.isPending;
  const isFresh = [pipelinesQuery, stagesQuery].every(
    (query) => query.fetchStatus === "idle" && !query.isError,
  );

  useEffect(() => {
    if (!isLoaded || isSaving.current || (shown && !isFresh)) return;
    const hasChanged = shown?.signature !== signature;
    if (!hasChanged && !mustRebuild.current) {
      if (isFresh) isOwnWrite.current = false;
      return;
    }
    if (shown && hasEdits.current && !isOwnWrite.current) {
      notify("crm.pipelines.reloaded", { type: "warning" });
    }
    const revision = (shown?.revision ?? 0) + (mustRebuild.current ? 1 : 0);
    isOwnWrite.current = false;
    mustRebuild.current = false;
    hasEdits.current = false;
    setShown({ pipeline, stages, signature, revision });
  }, [
    isLoaded,
    isFresh,
    signature,
    shown,
    savesDone,
    pipeline,
    stages,
    notify,
  ]);

  /** Runs a save unless one is running or its result is still being read */
  const runSave = useCallback(
    async (write: () => Promise<void>) => {
      if (isSaving.current) return;
      isSaving.current = true;
      isOwnWrite.current = true;
      try {
        await write();
      } catch {
        // the editor has reported it
        mustRebuild.current = true;
      } finally {
        await queryClient.invalidateQueries();
        isSaving.current = false;
        setSavesDone((done) => done + 1);
      }
    },
    [queryClient],
  );

  const setHasEdits = useCallback((value: boolean) => {
    hasEdits.current = value;
  }, []);

  return { shown, runSave, setHasEdits };
};
