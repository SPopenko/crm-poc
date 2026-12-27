import { useGetOne, useTranslate, type Identifier } from "ra-core";
import { Link } from "react-router";

import type { ApplicationSummary } from "../types";

/** "Re: Vacancy title · Unit" for a note linked to an application */
export const NoteRelatedVacancy = ({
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
  const label = application.unit_name
    ? `${application.vacancy_title} · ${application.unit_name}`
    : application.vacancy_title;
  return (
    <span>
      {translate("resources.notes.related_vacancy_prefix", { _: "Re:" })}{" "}
      <Link
        to={`/vacancies/${application.vacancy_id}/show`}
        className="underline hover:no-underline"
      >
        {label}
      </Link>
    </span>
  );
};
