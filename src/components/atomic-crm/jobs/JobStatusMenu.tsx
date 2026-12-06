import { useState } from "react";
import { ChevronDown } from "lucide-react";
import {
  useDataProvider,
  useNotify,
  useRefresh,
  useTranslate,
  useUpdate,
} from "ra-core";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";

import type { CrmDataProvider } from "../providers/types";
import { POSITION_FILLED_REASON } from "../root/defaultConfiguration";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type { JobStatus, JobSummary } from "../types";
import { isClosingStatus, JOB_STATUSES } from "./jobModel";

const JOB_CANCELLED_REASON = "job-cancelled";

type ClosingStatus = Extract<JobStatus, "filled" | "cancelled">;

/**
 * Status badge of the job page, as a menu. Filled and Cancelled offer to
 * reject the candidates still in the pipeline (closeJobAsFilled); the other
 * statuses are a plain update that reopens a closed job.
 */
export const JobStatusMenu = ({ job }: { job: JobSummary }) => {
  const translate = useTranslate();
  const refresh = useRefresh();
  const notify = useNotify();
  const [update] = useUpdate();
  const [closing, setClosing] = useState<ClosingStatus | null>(null);

  const handleSelect = (status: JobStatus) => {
    if (status === job.status) return;
    if (isClosingStatus(status)) {
      setClosing(status);
      return;
    }
    update(
      "jobs",
      {
        id: job.id,
        data: { status, closed_at: null },
        previousData: job,
      },
      {
        mutationMode: "pessimistic",
        onSuccess: () => refresh(),
        onError: () => notify("ra.notification.http_error", { type: "error" }),
      },
    );
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="sm"
              aria-label={translate("resources.jobs.fields.status")}
            />
          }
        >
          {translate(`resources.jobs.statuses.${job.status}`, {
            _: job.status,
          })}
          <ChevronDown className="h-4 w-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {JOB_STATUSES.map((status) => (
            <DropdownMenuItem
              key={status}
              className="cursor-pointer"
              disabled={status === job.status}
              onClick={() => handleSelect(status)}
            >
              {translate(`resources.jobs.statuses.${status}`, { _: status })}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {closing ? (
        <JobCloseDialog
          job={job}
          status={closing}
          onClose={() => setClosing(null)}
        />
      ) : null}
    </>
  );
};

const JobCloseDialog = ({
  job,
  status,
  onClose,
}: {
  job: JobSummary;
  status: ClosingStatus;
  onClose: () => void;
}) => {
  const translate = useTranslate();
  const notify = useNotify();
  const refresh = useRefresh();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const { rejectionReasons } = useConfigurationContext();
  const [rejectOthers, setRejectOthers] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const reason =
    status === "filled" ? POSITION_FILLED_REASON : JOB_CANCELLED_REASON;
  const reasonLabel =
    rejectionReasons.find((item) => item.value === reason)?.label ?? reason;
  const activeCount = job.active_count ?? 0;
  const statusLabel = translate(`resources.jobs.statuses.${status}`, {
    _: status,
  });

  const handleConfirm = async () => {
    setIsSaving(true);
    try {
      const { rejectedCount } = await dataProvider.closeJobAsFilled({
        jobId: job.id,
        status,
        rejectOthers: rejectOthers && activeCount > 0,
        rejectionReason: reason,
      });
      notify("resources.jobs.close.done", {
        type: "success",
        messageArgs: {
          smart_count: rejectedCount,
          status: statusLabel,
          _: "Job marked %{status}, %{smart_count} candidate rejected |||| Job marked %{status}, %{smart_count} candidates rejected",
        },
      });
      refresh();
      onClose();
    } catch (error: unknown) {
      notify(
        error instanceof Error ? error.message : "ra.notification.http_error",
        { type: "error" },
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {translate("resources.jobs.close.title", {
              status: statusLabel,
              _: "Mark job as %{status}",
            })}
          </DialogTitle>
          <DialogDescription>
            {translate("resources.jobs.close.description", {
              smart_count: activeCount,
              _: "%{smart_count} candidate is still in the pipeline. |||| %{smart_count} candidates are still in the pipeline.",
            })}
          </DialogDescription>
        </DialogHeader>
        {activeCount > 0 ? (
          <div className="flex items-center gap-2">
            <Checkbox
              id="job-close-reject-others"
              checked={rejectOthers}
              onCheckedChange={(checked) => setRejectOthers(checked === true)}
            />
            <Label htmlFor="job-close-reject-others">
              {translate("resources.jobs.close.reject_others", {
                reason: reasonLabel,
                _: 'Reject them with reason "%{reason}"',
              })}
            </Label>
          </div>
        ) : null}
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            {translate("ra.action.cancel")}
          </Button>
          <Button type="button" onClick={handleConfirm} disabled={isSaving}>
            {translate("resources.jobs.close.confirm", {
              status: statusLabel,
              _: "Mark %{status}",
            })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
