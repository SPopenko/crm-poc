import { useGetList, useTranslate, type Identifier } from "ra-core";
import { SelectInput } from "@/components/admin/select-input";

import type { ApplicationSummary } from "../types";

/**
 * "Related vacancy" of a note: one of the candidate's applications. Renders
 * nothing while the candidate is in no vacancy.
 */
export const NoteApplicationInput = ({
  contactId,
}: {
  contactId?: Identifier | null;
}) => {
  const translate = useTranslate();
  const { data: applications } = useGetList<ApplicationSummary>(
    "applications_summary",
    {
      filter: { contact_id: contactId },
      pagination: { page: 1, perPage: 100 },
      sort: { field: "stage_entered_at", order: "DESC" },
    },
    { enabled: contactId != null },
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
        name: application.company_name
          ? `${application.job_title} · ${application.company_name}`
          : application.job_title,
      }))}
      emptyText={translate("resources.notes.inputs.no_related_job", {
        _: "No related vacancy",
      })}
      parse={emptyToNull}
      helperText={false}
    />
  );
};

const emptyToNull = (value: unknown) => (value === "" ? null : value);
