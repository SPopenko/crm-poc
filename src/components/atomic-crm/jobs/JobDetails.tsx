import { useRecordContext, useTranslate } from "ra-core";

import type { JobSummary } from "../types";

/** Owned by E04 (jobs): the job's fields. This stub lists the main ones. */
export const JobDetails = () => {
  const translate = useTranslate();
  const job = useRecordContext<JobSummary>();
  if (!job) return null;
  const rows: Array<[string, string | number | null | undefined]> = [
    ["recruiter", job.recruiter_name],
    ["hiring_manager_id", job.hiring_manager_name],
    ["workplace", job.workplace],
    ["employment_type", job.employment_type],
    [
      "salary",
      job.salary_min || job.salary_max
        ? `${job.salary_min ?? "?"} – ${job.salary_max ?? "?"}`
        : null,
    ],
    ["effective_fee_percent", job.effective_fee_percent],
    ["openings", job.openings],
    ["opened_at", job.opened_at],
    ["skills", job.skills?.join(", ")],
  ];
  return (
    <div className="space-y-4 text-sm">
      <dl className="grid grid-cols-[12rem_1fr] gap-y-1">
        {rows.map(([field, value]) => (
          <div key={field} className="contents">
            <dt className="text-muted-foreground">
              {translate(`resources.jobs.fields.${field}`)}
            </dt>
            <dd>{value ?? "—"}</dd>
          </div>
        ))}
      </dl>
      {job.description ? (
        <p className="whitespace-pre-line">{job.description}</p>
      ) : null}
    </div>
  );
};
