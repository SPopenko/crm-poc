import { useGetOne, useTranslate, type Identifier } from "ra-core";
import { Link } from "react-router";

import type { ApplicationSummary } from "../types";

/** "Re: Vacancy title · Unit" for a note linked to an application */
export const NoteRelatedJob = ({
  applicationId,
}: {
  applicationId: Identifier;
}) => {
  const translate = useTranslate();
  const { data: application } = useGetOne<ApplicationSummary>(
    "applications_summary",
    { id: applicationId },
  );
  if (!application) return null;
  const label = application.company_name
    ? `${application.job_title} · ${application.company_name}`
    : application.job_title;
  return (
    <span>
      {translate("resources.notes.related_job_prefix", { _: "Re:" })}{" "}
      <Link
        to={`/jobs/${application.job_id}/show`}
        className="underline hover:no-underline"
      >
        {label}
      </Link>
    </span>
  );
};
