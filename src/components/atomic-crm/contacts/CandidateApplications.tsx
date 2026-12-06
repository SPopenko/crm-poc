import { useGetList, useRecordContext, useTranslate } from "ra-core";
import { Link } from "react-router";

import type { ApplicationSummary, Contact } from "../types";

/**
 * Slot owned by E08 (candidate profile): the candidate's applications. This
 * stub lists them with their job, client and current stage.
 */
export const CandidateApplications = () => {
  const translate = useTranslate();
  const record = useRecordContext<Contact>();
  const { data: applications } = useGetList<ApplicationSummary>(
    "applications_summary",
    {
      filter: { contact_id: record?.id },
      pagination: { page: 1, perPage: 50 },
      sort: { field: "stage_entered_at", order: "DESC" },
    },
    { enabled: record?.id != null },
  );
  if (!applications?.length) return null;
  return (
    <div className="mt-4">
      <h6 className="text-sm font-semibold mb-1">
        {translate("resources.applications.name", { smart_count: 2 })}
      </h6>
      <ul className="text-sm space-y-1">
        {applications.map((application) => (
          <li key={application.id} className="flex justify-between gap-2">
            <Link to={`/jobs/${application.job_id}/show`}>
              {application.job_title}
              {application.company_name ? ` · ${application.company_name}` : ""}
            </Link>
            <span className="text-muted-foreground">
              {application.stage_name}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};
