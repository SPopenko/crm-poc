import { useTranslate } from "ra-core";
import { DataTable } from "@/components/admin/data-table";
import { DateField } from "@/components/admin/date-field";

import type { Submission } from "../types";
import { getCandidateName, getDaysSinceSubmission } from "./submissionModel";
import { StageKindBadge } from "./StageKindBadge";

/**
 * The submission log columns, for any list context of the submissions view:
 * the Submissions page and the client page tab (which hides the client).
 */
export const SubmissionsTable = ({
  hideClient = false,
}: {
  hideClient?: boolean;
}) => {
  const translate = useTranslate();
  return (
    <DataTable<Submission>
      rowClick={(_, __, record) => `/jobs/${record.job_id}/show`}
      bulkActionButtons={false}
    >
      <DataTable.Col<Submission>
        source="submitted_at"
        label="resources.submissions.fields.submitted_at"
      >
        <DateField source="submitted_at" />
      </DataTable.Col>
      <DataTable.Col<Submission>
        source="last_name"
        label="resources.submissions.fields.candidate"
        render={getCandidateName}
      />
      <DataTable.Col<Submission>
        source="job_title"
        label="resources.submissions.fields.job_title"
      />
      {hideClient ? null : (
        <DataTable.Col<Submission>
          source="company_name"
          label="resources.submissions.fields.company_name"
        />
      )}
      <DataTable.Col<Submission>
        source="submitted_by_name"
        label="resources.submissions.fields.submitted_by"
        disableSort
      />
      <DataTable.Col<Submission>
        source="stage_name"
        label="resources.submissions.fields.stage_name"
        render={(record) => (
          <StageKindBadge kind={record.stage_kind} name={record.stage_name} />
        )}
      />
      <DataTable.Col<Submission>
        label={translate("resources.submissions.fields.days_since", {
          _: "Days since",
        })}
        render={(record) => getDaysSinceSubmission(record.submitted_at)}
      />
    </DataTable>
  );
};
