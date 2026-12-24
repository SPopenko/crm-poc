import { useMutation } from "@tanstack/react-query";
import { Briefcase } from "lucide-react";
import {
  useDataProvider,
  useGetList,
  useListContext,
  useNotify,
  useRefresh,
  useTranslate,
} from "ra-core";
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

import type { CrmDataProvider } from "../providers/types";
import { MANUAL_SOURCE } from "../jobs/jobModel";
import { useWorkableJobsFilter } from "../jobs/useWorkableJobsFilter";
import type { AddCandidatesToJobResult, Contact, JobSummary } from "../types";

const MAX_JOBS = 100;

interface AddToJobOutcome {
  job: JobSummary;
  result: AddCandidatesToJobResult;
}

/**
 * Bulk action of the candidates list: pick an open job, every selected
 * candidate gets an application in that job's entry stage. Candidates already
 * in the job are skipped and reported.
 */
export const ContactListAddToJobButton = () => {
  const translate = useTranslate();
  const { selectedIds = [], onUnselectItems } = useListContext<Contact>();
  const [open, setOpen] = useState(false);
  const [jobSearch, setJobSearch] = useState("");
  const [outcome, setOutcome] = useState<AddToJobOutcome | null>(null);
  const dataProvider = useDataProvider<CrmDataProvider>();
  const notify = useNotify();
  const refresh = useRefresh();

  const { filter, isReady } = useWorkableJobsFilter();
  const { data: jobs = [], isPending: isPendingJobs } = useGetList<JobSummary>(
    "jobs_summary",
    {
      filter,
      pagination: { page: 1, perPage: MAX_JOBS },
      sort: { field: "opened_at", order: "DESC" },
    },
    { enabled: open && isReady },
  );

  const { mutate: addToJob, isPending } = useMutation({
    mutationFn: async (job: JobSummary): Promise<AddToJobOutcome> => ({
      job,
      result: await dataProvider.addCandidatesToJob({
        jobId: job.id,
        contactIds: selectedIds,
        source: MANUAL_SOURCE,
      }),
    }),
    onSuccess: (added) => {
      // the selection is cleared on close: emptying it unmounts the bulk
      // toolbar, and this dialog with it
      setOutcome(added);
      refresh();
    },
    onError: (error) => {
      console.error("Add to job failed:", error);
      notify(
        translate("crm.candidates.add_to_job.error", {
          _: "Could not add the candidates to the vacancy",
        }),
        { type: "error" },
      );
    },
  });

  const close = () => {
    if (outcome) onUnselectItems();
    setOpen(false);
    setOutcome(null);
    setJobSearch("");
  };

  if (!selectedIds.length && !open) {
    return null;
  }

  const needle = jobSearch.trim().toLowerCase();
  const shownJobs = needle
    ? jobs.filter((job) =>
        `${job.title} ${job.company_name ?? ""}`.toLowerCase().includes(needle),
      )
    : jobs;

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="h-8"
      >
        <Briefcase />
        {translate("crm.candidates.add_to_job.button", {
          _: "+ Add to vacancy",
        })}
      </Button>
      <Dialog open={open} onOpenChange={(isOpen) => !isOpen && close()}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {translate("crm.candidates.add_to_job.title", {
                _: "Add candidates to a vacancy",
              })}
            </DialogTitle>
            <DialogDescription>
              {outcome
                ? null
                : translate("crm.candidates.add_to_job.description", {
                    _: "%{smart_count} candidate will join the first stage of the vacancy |||| %{smart_count} candidates will join the first stage of the vacancy",
                    smart_count: selectedIds.length,
                  })}
            </DialogDescription>
          </DialogHeader>
          {outcome ? (
            <AddToJobSummary outcome={outcome} />
          ) : (
            <div className="flex flex-col gap-2">
              <Input
                autoFocus
                value={jobSearch}
                onChange={(event) => setJobSearch(event.target.value)}
                placeholder={translate("crm.candidates.add_to_job.search", {
                  _: "Search open vacancies",
                })}
                aria-label="Search open vacancies"
              />
              <div className="max-h-80 overflow-y-auto flex flex-col">
                {isPendingJobs ? null : shownJobs.length ? (
                  shownJobs.map((job) => (
                    <Button
                      key={job.id}
                      variant="ghost"
                      className="justify-start h-auto py-2 text-left"
                      disabled={isPending}
                      onClick={() => addToJob(job)}
                    >
                      <span className="flex flex-col items-start">
                        <span className="font-medium">{job.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {[job.company_name, job.location]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                    </Button>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground p-2">
                    {translate("crm.candidates.add_to_job.no_jobs", {
                      _: "No open vacancy",
                    })}
                  </p>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={close}>
              {translate(outcome ? "ra.action.close" : "ra.action.cancel")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

const AddToJobSummary = ({ outcome }: { outcome: AddToJobOutcome }) => {
  const translate = useTranslate();
  const { job, result } = outcome;
  return (
    <div className="flex flex-col gap-2 text-sm" role="status">
      <p>
        {translate("crm.candidates.add_to_job.added", {
          _: "%{smart_count} candidate added to %{job} |||| %{smart_count} candidates added to %{job}",
          smart_count: result.added.length,
          job: job.title,
        })}
      </p>
      {result.skippedContactIds.length > 0 && (
        <p className="text-muted-foreground">
          {translate("crm.candidates.add_to_job.skipped", {
            _: "%{smart_count} already added, skipped |||| %{smart_count} already added, skipped",
            smart_count: result.skippedContactIds.length,
          })}
        </p>
      )}
      <Link to={`/jobs/${job.id}/show`} className="text-primary underline">
        {translate("crm.candidates.add_to_job.open_job", {
          _: "Open the job pipeline",
        })}
      </Link>
    </div>
  );
};
