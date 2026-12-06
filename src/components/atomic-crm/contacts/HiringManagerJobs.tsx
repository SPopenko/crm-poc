import { useGetList, useRecordContext, useTranslate } from "ra-core";
import { Link } from "react-router";
import { Separator } from "@/components/ui/separator";

import type { Contact, JobSummary } from "../types";

/** For a hiring manager (client_contact): the jobs they manage */
export const HiringManagerJobs = () => {
  const translate = useTranslate();
  const record = useRecordContext<Contact>();
  const { data: jobs = [], isPending } = useGetList<JobSummary>(
    "jobs_summary",
    {
      filter: { hiring_manager_id: record?.id },
      pagination: { page: 1, perPage: 100 },
      sort: { field: "opened_at", order: "DESC" },
    },
    { enabled: record?.id != null },
  );
  if (!record) return null;
  return (
    <section className="mt-6">
      <h6 className="text-lg font-semibold">
        {translate("resources.contacts.profile.managed_jobs", {
          _: "Jobs managed (%{count})",
          count: jobs.length,
        })}
      </h6>
      <Separator className="my-2" />
      {!isPending && jobs.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {translate("resources.contacts.profile.no_managed_jobs", {
            _: "Manages no job yet.",
          })}
        </p>
      )}
      <ul className="divide-y text-sm">
        {jobs.map((job) => (
          <li key={job.id} className="flex justify-between gap-2 py-2">
            <Link to={`/jobs/${job.id}/show`} className="hover:underline">
              {job.title}
            </Link>
            <span className="text-muted-foreground">
              {translate(`resources.jobs.statuses.${job.status}`, {
                _: job.status,
              })}
              {" · "}
              {translate("resources.contacts.profile.active_candidates", {
                _: "%{count} active",
                count: job.active_count ?? 0,
              })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};
