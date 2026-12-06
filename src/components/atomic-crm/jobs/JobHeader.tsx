import { useRecordContext, useTranslate } from "ra-core";
import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";

import type { JobSummary } from "../types";

/** Slot owned by E04 (jobs): title, client, status and key numbers of a job */
export const JobHeader = () => {
  const translate = useTranslate();
  const job = useRecordContext<JobSummary>();
  if (!job) return null;
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold">{job.title}</h1>
        <div className="text-sm text-muted-foreground">
          <Link to={`/companies/${job.company_id}/show`}>
            {job.company_name}
          </Link>
          {job.location ? ` · ${job.location}` : ""}
          {job.job_type_name ? ` · ${job.job_type_name}` : ""}
        </div>
      </div>
      <div className="flex items-center gap-2 text-sm">
        <Badge variant="outline">
          {translate(`resources.jobs.statuses.${job.status}`, {
            _: job.status,
          })}
        </Badge>
        <span className="text-muted-foreground">
          {translate("resources.jobs.active_count", {
            smart_count: job.active_count ?? 0,
          })}
        </span>
      </div>
    </div>
  );
};
