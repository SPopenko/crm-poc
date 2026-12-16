import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslate } from "ra-core";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import type { JobSummary } from "../types";
import { isClosingStatus, JOB_STATUSES } from "./jobModel";
import type { ClosingStatus } from "./closeVacancy";
import { useVacancyPermissions } from "./useVacancyPermissions";
import { VacancyCloseDialog } from "./VacancyCloseDialog";

/**
 * Status select of the vacancy page. Only Filled and Cancelled can be picked,
 * by the working recruiter or an administrator: both ask for a closure
 * reason. A closed vacancy is never reopened, so its select is read-only.
 */
export const JobStatusMenu = ({ job }: { job: JobSummary }) => {
  const translate = useTranslate();
  const { canWork } = useVacancyPermissions(job);
  const [closing, setClosing] = useState<ClosingStatus | null>(null);

  const label = (status: string) =>
    translate(`resources.jobs.statuses.${status}`, { _: status });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={!canWork}
          render={
            <Button
              variant="outline"
              size="sm"
              aria-label={translate("resources.jobs.fields.status")}
            />
          }
        >
          {label(job.status)}
          <ChevronDown className="h-4 w-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {JOB_STATUSES.map((status) => (
            <DropdownMenuItem
              key={status}
              className="cursor-pointer"
              disabled={status === job.status}
              onClick={() => {
                if (isClosingStatus(status)) setClosing(status);
              }}
            >
              {label(status)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {closing ? (
        <VacancyCloseDialog
          job={job}
          status={closing}
          onClose={() => setClosing(null)}
        />
      ) : null}
    </>
  );
};
