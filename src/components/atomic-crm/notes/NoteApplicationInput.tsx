import { useGetList, useTranslate, type Identifier } from "ra-core";
import { SelectInput } from "@/components/admin/select-input";

import type { ApplicationSummary } from "../types";

/**
 * "Related vacancy" of a note: one of the candidate's applications. Renders
 * nothing while the candidate is in no vacancy.
 */
export const NoteApplicationInput = ({
  candidateId,
}: {
  candidateId?: Identifier | null;
}) => {
  const translate = useTranslate();
  const { data: applications } = useGetList<ApplicationSummary>(
    "applications_summary",
    {
      filter: { candidate_id: candidateId },
      pagination: { page: 1, perPage: 100 },
      sort: { field: "stage_entered_at", order: "DESC" },
    },
    { enabled: candidateId != null },
  );
  if (!applications?.length) return null;
  return (
    <SelectInput
      source="application_id"
      label={translate("resources.notes.fields.application_id", {
        _: "Related vacancy",
      })}
      choices={applications.map((application) => ({
        id: application.id,
        name: application.unit_name
          ? `${application.vacancy_title} · ${application.unit_name}`
          : application.vacancy_title,
      }))}
      emptyText={translate("resources.notes.inputs.no_related_vacancy", {
        _: "No related vacancy",
      })}
      parse={emptyToNull}
      helperText={false}
    />
  );
};

const emptyToNull = (value: unknown) => (value === "" ? null : value);
