import { useState } from "react";
import { useGetList, useRefresh, useTranslate } from "ra-core";
import { Button } from "@/components/ui/button";

import { EditSheet } from "../misc/EditSheet";
import type { Job, JobSummary } from "../types";
import { JobInputs } from "./JobInputs";
import { JobPipelineSwitchDialog } from "./JobPipelineSwitchDialog";

export interface JobEditSheetProps {
  job: JobSummary;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Edit sheet of a job. Status changes go through the job page status menu (so
 * closing a job offers the bulk reject), and a job with candidates changes
 * pipeline through the stage mapping dialog, never by a plain save.
 */
export const JobEditSheet = ({
  job,
  open,
  onOpenChange,
}: JobEditSheetProps) => {
  const translate = useTranslate();
  const refresh = useRefresh();
  const [switchOpen, setSwitchOpen] = useState(false);
  const hasApplications = useJobHasApplications(job);
  if (!open) return null;
  return (
    <>
      <EditSheet
        resource="jobs"
        id={job.id}
        open={open}
        onOpenChange={onOpenChange}
        mutationMode="pessimistic"
        redirect={false}
        title={translate("resources.jobs.action.edit", { _: "Edit job" })}
        transform={(data: Partial<Job>) => ({
          ...data,
          fee_percent: data.fee_percent ?? null,
        })}
        mutationOptions={{
          onSuccess: () => {
            refresh();
            onOpenChange(false);
          },
        }}
      >
        <JobInputs
          showStatus={false}
          canEditPipeline={!hasApplications}
          pipelineAction={
            hasApplications ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setSwitchOpen(true)}
              >
                {translate("resources.jobs.action.change_pipeline", {
                  _: "Change pipeline",
                })}
              </Button>
            ) : null
          }
        />
      </EditSheet>
      {switchOpen ? (
        <JobPipelineSwitchDialog
          job={job}
          onClose={() => setSwitchOpen(false)}
          onSwitched={() => {
            setSwitchOpen(false);
            onOpenChange(false);
            refresh();
          }}
        />
      ) : null}
    </>
  );
};

/** Any application, rejected ones included, ties the job to its pipeline stages */
const useJobHasApplications = (job: JobSummary): boolean => {
  const { total } = useGetList("applications", {
    filter: { job_id: job.id },
    pagination: { page: 1, perPage: 1 },
    sort: { field: "id", order: "ASC" },
  });
  return (total ?? 0) > 0;
};
