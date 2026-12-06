import {
  Archive,
  ArchiveRestore,
  Copy,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import {
  useDataProvider,
  useGetList,
  useNotify,
  useRefresh,
  useTranslate,
  type Identifier,
} from "ra-core";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import {
  deletePipeline,
  duplicatePipeline,
  setDefaultPipeline,
} from "../../pipelines/pipelineActions";
import { countBy } from "../../pipelines/pipelineEditing";
import { PipelineStageEditor } from "../../pipelines/PipelineStageEditor";
import type { CrmDataProvider } from "../../providers/types";
import type { Job, JobType, Pipeline, PipelineStage } from "../../types";
import { SettingsSection } from "./SettingsSection";

const ALL = { page: 1, perPage: 10000 };

/**
 * Settings › Pipelines (pipelines.md, Settings UI): the list of pipelines
 * with New, Duplicate, Set default, Archive / Delete, and the stage editor of
 * the selected one.
 */
export const PipelinesTab = () => {
  const translate = useTranslate();
  const notify = useNotify();
  const refresh = useRefresh();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const { data: pipelines } = useGetList<Pipeline>("pipelines", {
    pagination: ALL,
    sort: { field: "id", order: "ASC" },
  });
  const { data: stages } = useGetList<PipelineStage>("pipeline_stages", {
    pagination: ALL,
    sort: { field: "position", order: "ASC" },
  });
  const { data: jobs } = useGetList<Job>("jobs", { pagination: ALL });
  const { data: jobTypes } = useGetList<JobType>("job_types", {
    pagination: ALL,
  });
  const [selectedId, setSelectedId] = useState<Identifier | "new" | null>(null);

  const stageCounts = useMemo(() => countBy(stages, "pipeline_id"), [stages]);
  const jobCounts = useMemo(() => countBy(jobs, "pipeline_id"), [jobs]);
  const jobTypeCounts = useMemo(
    () => countBy(jobTypes, "pipeline_id"),
    [jobTypes],
  );
  const isUsed = (pipeline: Pipeline) =>
    (jobCounts[String(pipeline.id)] ?? 0) +
      (jobTypeCounts[String(pipeline.id)] ?? 0) >
    0;
  const stagesOf = (pipelineId: Identifier) =>
    (stages ?? []).filter(
      (stage) => String(stage.pipeline_id) === String(pipelineId),
    );

  const currentId = selectedId ?? pipelines?.[0]?.id ?? null;
  const selected =
    currentId === "new"
      ? undefined
      : pipelines?.find((pipeline) => pipeline.id === currentId);
  const currentDefault = pipelines?.find((pipeline) => pipeline.is_default);

  const run = async (action: () => Promise<unknown>, message: string) => {
    try {
      await action();
      notify(message);
      refresh();
    } catch (error: unknown) {
      notify(
        error instanceof Error ? error.message : "ra.notification.http_error",
        { type: "error" },
      );
    }
  };

  return (
    <SettingsSection title="resources.pipelines.name">
      <div className="space-y-4">
        <div className="space-y-2">
          <ul className="grid gap-2 sm:grid-cols-2">
            {pipelines?.map((pipeline) => (
              <li key={pipeline.id}>
                <button
                  type="button"
                  aria-current={pipeline.id === currentId ? "true" : undefined}
                  onClick={() => setSelectedId(pipeline.id)}
                  className={cn(
                    "w-full rounded-md border px-3 py-2 text-left text-sm",
                    pipeline.id === currentId && "border-primary bg-accent",
                    pipeline.archived_at && "opacity-60",
                  )}
                >
                  <span className="flex items-center gap-1 font-medium">
                    {pipeline.name}
                    {pipeline.is_default ? (
                      <Badge variant="secondary">
                        {translate("resources.pipelines.default")}
                      </Badge>
                    ) : null}
                    {pipeline.archived_at ? (
                      <Badge variant="outline">
                        {translate("crm.pipelines.archived")}
                      </Badge>
                    ) : null}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {translate("crm.pipelines.stage_count", {
                      smart_count: stageCounts[String(pipeline.id)] ?? 0,
                    })}{" "}
                    ·{" "}
                    {translate("crm.pipelines.job_count", {
                      smart_count: jobCounts[String(pipeline.id)] ?? 0,
                    })}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => setSelectedId("new")}
          >
            <Plus className="h-4 w-4 mr-1" />
            {translate("crm.pipelines.action.new")}
          </Button>
        </div>

        <div className="space-y-4">
          {selected ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  run(async () => {
                    const copy = await duplicatePipeline(
                      dataProvider,
                      selected,
                      stagesOf(selected.id),
                      translate("crm.pipelines.copy_suffix"),
                    );
                    setSelectedId(copy.id);
                  }, "crm.pipelines.duplicated")
                }
              >
                <Copy className="h-4 w-4 mr-1" />
                {translate("crm.pipelines.action.duplicate")}
              </Button>
              {!selected.is_default ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    run(
                      () =>
                        setDefaultPipeline(
                          dataProvider,
                          selected,
                          currentDefault,
                        ),
                      "crm.pipelines.default_set",
                    )
                  }
                >
                  <Star className="h-4 w-4 mr-1" />
                  {translate("crm.pipelines.action.set_default")}
                </Button>
              ) : null}
              {selected.archived_at ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    run(
                      () =>
                        dataProvider.update<Pipeline>("pipelines", {
                          id: selected.id,
                          data: { archived_at: null },
                          previousData: selected,
                        }),
                      "crm.pipelines.restored",
                    )
                  }
                >
                  <ArchiveRestore className="h-4 w-4 mr-1" />
                  {translate("crm.pipelines.action.restore")}
                </Button>
              ) : isUsed(selected) ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={selected.is_default}
                  title={
                    selected.is_default
                      ? translate("crm.pipelines.default_cannot_archive")
                      : undefined
                  }
                  onClick={() =>
                    run(
                      () =>
                        dataProvider.update<Pipeline>("pipelines", {
                          id: selected.id,
                          data: { archived_at: new Date().toISOString() },
                          previousData: selected,
                        }),
                      "crm.pipelines.archived_done",
                    )
                  }
                >
                  <Archive className="h-4 w-4 mr-1" />
                  {translate("crm.pipelines.action.archive")}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={selected.is_default}
                  onClick={() =>
                    run(async () => {
                      await deletePipeline(
                        dataProvider,
                        selected,
                        stagesOf(selected.id),
                      );
                      setSelectedId(null);
                    }, "crm.pipelines.deleted")
                  }
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  {translate("crm.pipelines.action.delete")}
                </Button>
              )}
            </div>
          ) : null}
          {currentId === "new" || (selected && stages) ? (
            <PipelineStageEditor
              // reset the draft whenever the saved pipeline changes
              key={`${String(currentId)}-${selected?.name}-${JSON.stringify(
                selected ? stagesOf(selected.id) : [],
              )}`}
              pipeline={selected}
              stages={selected ? stagesOf(selected.id) : []}
              onSaved={(pipeline) => setSelectedId(pipeline.id)}
            />
          ) : null}
        </div>
      </div>
    </SettingsSection>
  );
};
