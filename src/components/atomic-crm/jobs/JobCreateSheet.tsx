import { useGetIdentity, useTranslate } from "ra-core";
import type { Identifier } from "ra-core";

import { CreateSheet } from "../misc/CreateSheet";
import type { Job } from "../types";
import { JobInputs } from "./JobInputs";
import { getNewJobDefaults } from "./jobModel";

export interface JobCreateSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Preselected client, e.g. when opened from a client page */
  companyId?: Identifier;
}

const today = () => new Date().toISOString().slice(0, 10);

/** "New job" sheet; opens the job page once saved */
export const JobCreateSheet = ({
  open,
  onOpenChange,
  companyId,
}: JobCreateSheetProps) => {
  const translate = useTranslate();
  const { identity } = useGetIdentity();
  if (!open) return null;
  return (
    <CreateSheet
      resource="jobs"
      open={open}
      onOpenChange={onOpenChange}
      title={translate("resources.jobs.action.new", { _: "New job" })}
      defaultValues={getNewJobDefaults(identity?.id, companyId)}
      transform={(data: Partial<Job>) => ({
        ...data,
        fee_percent: data.fee_percent ?? null,
        opened_at: data.opened_at ?? today(),
        created_at: new Date().toISOString(),
      })}
    >
      <JobInputs showStatus={false} />
    </CreateSheet>
  );
};
