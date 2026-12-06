import { useState } from "react";
import type { Identifier } from "ra-core";
import { useGetList, useTranslate } from "ra-core";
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

import { StageMappingDialog } from "../pipelines/StageMappingDialog";
import type { JobSummary, Pipeline } from "../types";
import { SimpleSelect } from "./SimpleSelect";

export interface JobPipelineSwitchDialogProps {
  job: Pick<JobSummary, "id" | "pipeline_id">;
  onClose: () => void;
  onSwitched: () => void;
}

/**
 * Changing the pipeline of a job that has candidates: pick the new pipeline,
 * then E02's stage mapping dialog moves every application (switchJobPipeline).
 */
export const JobPipelineSwitchDialog = ({
  job,
  onClose,
  onSwitched,
}: JobPipelineSwitchDialogProps) => {
  const translate = useTranslate();
  const [pipelineId, setPipelineId] = useState<string | null>(null);
  const [mapping, setMapping] = useState<Identifier | null>(null);
  const { data: pipelines } = useGetList<Pipeline>("pipelines", {
    pagination: { page: 1, perPage: 100 },
    sort: { field: "name", order: "ASC" },
  });

  if (mapping != null) {
    return (
      <StageMappingDialog
        jobId={job.id}
        fromPipelineId={job.pipeline_id}
        toPipelineId={mapping}
        onCancel={onClose}
        onSwitched={onSwitched}
      />
    );
  }

  const options = (pipelines ?? [])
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
        <div className="flex flex-col gap-2">
          <Label htmlFor="job-pipeline-switch">
            {translate("resources.jobs.fields.pipeline_id")}
          </Label>
          <SimpleSelect
            id="job-pipeline-switch"
            value={pipelineId}
            options={options}
            onChange={setPipelineId}
          />
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            {translate("ra.action.cancel")}
          </Button>
          <Button
            type="button"
            disabled={!pipelineId}
            onClick={() => pipelineId && setMapping(pipelineId)}
          >
            {translate("ra.action.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
