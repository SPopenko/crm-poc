import { useMemo, useState } from "react";
import type { Identifier } from "ra-core";
import { useDataProvider, useGetList, useNotify, useTranslate } from "ra-core";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

import type { CrmDataProvider } from "../providers/types";
import type {
  Application,
  JobSummary,
  Pipeline,
  PipelineStage,
} from "../types";
import { getDefaultStageMapping } from "./jobModel";
import { SimpleSelect } from "./SimpleSelect";

export interface JobPipelineSwitchDialogProps {
  job: Pick<JobSummary, "id" | "pipeline_id">;
  onClose: () => void;
  onSwitched: () => void;
}

/**
 * Switches the pipeline of a job that has candidates: pick the new pipeline,
 * then the stage of the new pipeline each occupied stage maps to
 * (switchJobPipeline). Stand-in for E02's stage mapping dialog.
 */
export const JobPipelineSwitchDialog = ({
  job,
  onClose,
  onSwitched,
}: JobPipelineSwitchDialogProps) => {
  const translate = useTranslate();
  const notify = useNotify();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const [pipelineId, setPipelineId] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Record<string, Identifier>>({});
  const [isSaving, setIsSaving] = useState(false);

  const { data: pipelines } = useGetList<Pipeline>("pipelines", {
    pagination: { page: 1, perPage: 100 },
    sort: { field: "name", order: "ASC" },
  });
  const { data: stages } = useGetList<PipelineStage>("pipeline_stages", {
    pagination: { page: 1, perPage: 1000 },
    sort: { field: "position", order: "ASC" },
  });
  const { data: applications } = useGetList<Application>("applications", {
    filter: { job_id: job.id },
    pagination: { page: 1, perPage: 1000 },
    sort: { field: "id", order: "ASC" },
  });

  const occupiedStages = useMemo(() => {
    const occupied = new Set(
      (applications ?? []).map((application) => String(application.stage_id)),
    );
    return (stages ?? []).filter(
      (stage) =>
        String(stage.pipeline_id) === String(job.pipeline_id) &&
        occupied.has(String(stage.id)),
    );
  }, [applications, stages, job.pipeline_id]);

  const newStages = useMemo(
    () =>
      (stages ?? []).filter(
        (stage) => String(stage.pipeline_id) === String(pipelineId),
      ),
    [stages, pipelineId],
  );

  const mapping = useMemo(
    () => ({
      ...getDefaultStageMapping(occupiedStages, newStages),
      ...overrides,
    }),
    [occupiedStages, newStages, overrides],
  );

  const countByStage = (stageId: Identifier) =>
    (applications ?? []).filter(
      (application) => String(application.stage_id) === String(stageId),
    ).length;

  const handleConfirm = async () => {
    if (!pipelineId) return;
    setIsSaving(true);
    try {
      await dataProvider.switchJobPipeline({
        jobId: job.id,
        pipelineId,
        stageMapping: mapping,
      });
      notify("resources.jobs.pipeline_switch.done", {
        type: "success",
        messageArgs: { _: "Pipeline changed" },
      });
      onSwitched();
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

  const pipelineOptions = (pipelines ?? [])
    .filter(
      (pipeline) =>
        String(pipeline.id) !== String(job.pipeline_id) &&
        !pipeline.archived_at,
    )
    .map((pipeline) => ({ value: String(pipeline.id), label: pipeline.name }));

  return (
    <Dialog open onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {translate("resources.jobs.pipeline_switch.title", {
              _: "Change pipeline",
            })}
          </DialogTitle>
          <DialogDescription>
            {translate("resources.jobs.pipeline_switch.description", {
              _: "Choose where the candidates of each stage go in the new pipeline.",
            })}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="job-pipeline-switch">
              {translate("resources.jobs.fields.pipeline_id")}
            </Label>
            <SimpleSelect
              id="job-pipeline-switch"
              value={pipelineId}
              options={pipelineOptions}
              onChange={(value) => {
                setPipelineId(value);
                setOverrides({});
              }}
            />
          </div>
          {pipelineId
            ? occupiedStages.map((stage) => (
                <div
                  key={stage.id}
                  className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm"
                >
                  <span>
                    {stage.name}{" "}
                    <span className="text-muted-foreground">
                      ({countByStage(stage.id)})
                    </span>
                  </span>
                  <span aria-hidden>→</span>
                  <SimpleSelect
                    aria-label={stage.name}
                    value={
                      mapping[String(stage.id)] != null
                        ? String(mapping[String(stage.id)])
                        : null
                    }
                    options={newStages.map((target) => ({
                      value: String(target.id),
                      label: target.name,
                    }))}
                    onChange={(value) =>
                      setOverrides((previous) => ({
                        ...previous,
                        [String(stage.id)]: value,
                      }))
                    }
                  />
                </div>
              ))
            : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            {translate("ra.action.cancel")}
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={!pipelineId || isSaving}
          >
            {translate("ra.action.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
