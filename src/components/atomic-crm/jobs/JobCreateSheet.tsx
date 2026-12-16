import { useDataProvider, useTranslate } from "ra-core";
import type { Identifier } from "ra-core";

import { CreateSheet } from "../misc/CreateSheet";
import type { Job, JobType, Pipeline } from "../types";
import { JobInputs } from "./JobInputs";
import { getNewJobDefaults } from "./jobModel";

export interface JobCreateSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Preselected unit, e.g. when opened from a unit page */
  companyId?: Identifier;
}

const today = () => new Date().toISOString().slice(0, 10);

/** "New vacancy" sheet; opens the vacancy page once saved */
export const JobCreateSheet = ({
  open,
  onOpenChange,
  companyId,
}: JobCreateSheetProps) => {
  const translate = useTranslate();
  const dataProvider = useDataProvider();
  if (!open) return null;

  // v1 columns (job type, pipeline) stay required until story #86 drops them:
  // a vacancy always gets the single recruitment pipeline
  const withPipeline = async (data: Partial<Job>): Promise<Partial<Job>> => {
    const [{ data: pipelines }, { data: jobTypes }] = await Promise.all([
      dataProvider.getList<Pipeline>("pipelines", {
        pagination: { page: 1, perPage: 1 },
        sort: { field: "id", order: "ASC" },
        filter: {},
      }),
      dataProvider.getList<JobType>("job_types", {
        pagination: { page: 1, perPage: 1 },
        sort: { field: "id", order: "ASC" },
        filter: {},
      }),
    ]);
    return {
      ...data,
      pipeline_id: data.pipeline_id ?? pipelines[0]?.id,
      job_type_id: data.job_type_id ?? jobTypes[0]?.id,
    };
  };

  return (
    <CreateSheet
      resource="jobs"
      open={open}
      onOpenChange={onOpenChange}
      title={translate("resources.jobs.action.new", { _: "New vacancy" })}
      defaultValues={getNewJobDefaults(companyId)}
      transform={async (data: Partial<Job>) => ({
        ...(await withPipeline(data)),
        opened_at: data.opened_at ?? today(),
        created_at: new Date().toISOString(),
      })}
    >
      <JobInputs />
    </CreateSheet>
  );
};
