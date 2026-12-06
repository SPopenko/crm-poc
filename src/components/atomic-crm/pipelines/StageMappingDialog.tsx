import {
  useDataProvider,
  useGetList,
  useNotify,
  useRefresh,
  useTranslate,
  type Identifier,
} from "ra-core";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { CrmDataProvider } from "../providers/types";
import type { Application, Job, PipelineStage } from "../types";
import { countBy, prefillStageMapping } from "./pipelineEditing";
import { sortStagesForBoard } from "./stageKinds";

export interface StageMappingDialogProps {
  jobId: Identifier;
  /** The job's current pipeline */
  fromPipelineId: Identifier;
  /** The pipeline the job switches to */
  toPipelineId: Identifier;
  onCancel: () => void;
  /** Called with the updated job once every application has moved */
  onSwitched?: (job: Job) => void;
}

const useStages = (pipelineId: Identifier) =>
  useGetList<PipelineStage>("pipeline_stages", {
    filter: { pipeline_id: pipelineId },
    pagination: { page: 1, perPage: 100 },
    sort: { field: "position", order: "ASC" },
  }).data;

/**
 * Switches a job to another pipeline (pipelines.md, "Changing a job's
 * pipeline"): maps each current stage holding applications to a stage of the
 * new pipeline, prefilled by kind then position, then calls
 * switchJobPipeline. E04 renders it when a job with applications changes
 * pipeline.
 */
export const StageMappingDialog = ({
  jobId,
  fromPipelineId,
  toPipelineId,
  onCancel,
  onSwitched,
}: StageMappingDialogProps) => {
  const translate = useTranslate();
  const notify = useNotify();
  const refresh = useRefresh();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const fromStages = useStages(fromPipelineId);
  const toStages = useStages(toPipelineId);
  const { data: applications } = useGetList<Application>("applications", {
    filter: { job_id: jobId },
    pagination: { page: 1, perPage: 10000 },
  });
  const countsByStage = useMemo(
    () => countBy(applications, "stage_id"),
    [applications],
  );
  const stagesWithApplications = useMemo(
    () =>
      sortStagesForBoard(fromStages ?? []).filter(
        (stage) => countsByStage[String(stage.id)] > 0,
      ),
    [fromStages, countsByStage],
  );
  const [mapping, setMapping] = useState<Record<string, Identifier>>({});
  useEffect(() => {
    if (fromStages && toStages) {
      setMapping(prefillStageMapping(fromStages, toStages));
    }
  }, [fromStages, toStages]);
  const [isSaving, setIsSaving] = useState(false);
  const isReady = fromStages != null && toStages != null && applications;

  const confirm = async () => {
    setIsSaving(true);
    try {
      const job = await dataProvider.switchJobPipeline({
        jobId,
        pipelineId: toPipelineId,
        stageMapping: Object.fromEntries(
          stagesWithApplications.map((stage) => [
            String(stage.id),
            mapping[String(stage.id)],
          ]),
        ),
      });
      notify("crm.pipelines.mapping.done", {
        messageArgs: { smart_count: applications?.length ?? 0 },
      });
      refresh();
      onSwitched?.(job);
    } catch (error: unknown) {
      notify(
        error instanceof Error ? error.message : "ra.notification.http_error",
        {
          type: "error",
        },
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => (!open ? onCancel() : undefined)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{translate("crm.pipelines.mapping.title")}</DialogTitle>
          <DialogDescription>
            {translate("crm.pipelines.mapping.description", {
              smart_count: applications?.length ?? 0,
            })}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {stagesWithApplications.map((stage) => (
            <label
              key={stage.id}
              className="grid grid-cols-2 items-center gap-2 text-sm"
            >
              <span>
                {stage.name} ({countsByStage[String(stage.id)]})
              </span>
              <select
                aria-label={translate("crm.pipelines.mapping.target", {
                  name: stage.name,
                })}
                className="rounded-md border bg-background px-2 py-1"
                value={String(mapping[String(stage.id)] ?? "")}
                onChange={(event) =>
                  setMapping({
                    ...mapping,
                    [String(stage.id)]: event.target.value,
                  })
                }
              >
                {sortStagesForBoard(toStages ?? []).map((target) => (
                  <option key={target.id} value={String(target.id)}>
                    {target.name}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onCancel}>
            {translate("ra.action.cancel")}
          </Button>
          <Button
            type="button"
            onClick={confirm}
            disabled={!isReady || isSaving}
          >
            {translate("crm.pipelines.mapping.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
