import { useRefresh, useTranslate } from "ra-core";

import { EditSheet } from "../misc/EditSheet";
import type { JobSummary } from "../types";
import { JobInputs } from "./JobInputs";

export interface JobEditSheetProps {
  job: JobSummary;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Edit sheet of a vacancy: the same form as Create. Status changes go through
 * the vacancy page status menu, so closing offers to decline the rest.
 */
export const JobEditSheet = ({
  job,
  open,
  onOpenChange,
}: JobEditSheetProps) => {
  const translate = useTranslate();
  const refresh = useRefresh();
  if (!open) return null;
  return (
    <EditSheet
      resource="jobs"
      id={job.id}
      open={open}
      onOpenChange={onOpenChange}
      mutationMode="pessimistic"
      redirect={false}
      title={translate("resources.jobs.action.edit", { _: "Edit vacancy" })}
      mutationOptions={{
        onSuccess: () => {
          refresh();
          onOpenChange(false);
        },
      }}
    >
      <JobInputs showStatus={false} />
    </EditSheet>
  );
};
