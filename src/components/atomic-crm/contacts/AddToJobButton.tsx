import { useState } from "react";
import {
  useDataProvider,
  useGetList,
  useNotify,
  useRefresh,
  useTranslate,
  type Identifier,
} from "ra-core";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { CrmDataProvider } from "../providers/types";
import { MANUAL_SOURCE } from "../jobs/jobModel";
import { useWorkableJobsFilter } from "../jobs/useWorkableJobsFilter";
import type { Contact, JobSummary } from "../types";

/** "Add to vacancy": pick an open vacancy, then addCandidatesToJob puts the candidate in its entry stage */
export const AddToJobButton = ({
  contact,
  excludedJobIds,
}: {
  contact: Contact;
  /** Jobs the candidate is already in */
  excludedJobIds: Identifier[];
}) => {
  const translate = useTranslate();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Plus />
        {translate("resources.contacts.profile.add_to_job", {
          _: "Add to vacancy",
        })}
      </Button>
      {open && (
        <AddToJobDialog
          contact={contact}
          excludedJobIds={excludedJobIds}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
};

const AddToJobDialog = ({
  contact,
  excludedJobIds,
  onClose,
}: {
  contact: Contact;
  excludedJobIds: Identifier[];
  onClose: () => void;
}) => {
  const translate = useTranslate();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const notify = useNotify();
  const refresh = useRefresh();
  const [jobId, setJobId] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const { filter, isReady } = useWorkableJobsFilter();
  const { data: jobs = [], isPending } = useGetList<JobSummary>(
    "jobs_summary",
    {
      filter,
      pagination: { page: 1, perPage: 500 },
      sort: { field: "title", order: "ASC" },
    },
    { enabled: isReady },
  );
  const excluded = new Set(excludedJobIds.map(String));
  const choices = jobs.filter((job) => !excluded.has(String(job.id)));

  const handleAdd = async () => {
    const job = choices.find((choice) => String(choice.id) === jobId);
    if (!job) return;
    setIsSaving(true);
    try {
      await dataProvider.addCandidatesToJob({
        jobId: job.id,
        contactIds: [contact.id],
        source: MANUAL_SOURCE,
      });
      notify("resources.contacts.profile.added_to_job", {
        messageArgs: { _: "Added to %{job}", job: job.title },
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
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {translate("resources.contacts.profile.add_to_job_title", {
              _: "Add %{name} to a vacancy",
              name: `${contact.first_name} ${contact.last_name}`,
            })}
          </DialogTitle>
        </DialogHeader>
        {!isPending && choices.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {translate("resources.contacts.profile.no_open_jobs", {
              _: "No other open vacancy.",
            })}
          </p>
        ) : (
          <select
            aria-label={translate("resources.contacts.profile.job", {
              _: "Vacancy",
            })}
            className="w-full rounded-md border bg-background px-2 py-2 text-sm"
            value={jobId}
            onChange={(event) => setJobId(event.target.value)}
          >
            <option value="">
              {translate("resources.contacts.profile.pick_job", {
                _: "Pick an open vacancy…",
              })}
            </option>
            {choices.map((job) => (
              <option key={job.id} value={String(job.id)}>
                {job.company_name
                  ? `${job.title} · ${job.company_name}`
                  : job.title}
              </option>
            ))}
          </select>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {translate("ra.action.cancel")}
          </Button>
          <Button disabled={!jobId || isSaving} onClick={handleAdd}>
            {translate("resources.contacts.profile.add_to_job", {
              _: "Add to vacancy",
            })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
