import { useTranslate } from "ra-core";
import { List } from "@/components/admin/list";
import { DataTable } from "@/components/admin/data-table";
import { DateField } from "@/components/admin/date-field";

import type { Submission } from "../types";

/** Owned by E03 (submissions): every candidate submitted to a client */
export const SubmissionList = () => {
  const translate = useTranslate();
  return (
    <List
      resource="submissions"
      sort={{ field: "submitted_at", order: "DESC" }}
      perPage={25}
      title={translate("resources.submissions.name", { smart_count: 2 })}
    >
      <DataTable<Submission>
        rowClick={(_, __, record) => `/jobs/${record.job_id}/show`}
        bulkActionButtons={false}
      >
        <DataTable.Col
          source="submitted_at"
          label="resources.submissions.fields.submitted_at"
        >
          <DateField source="submitted_at" />
        </DataTable.Col>
        <DataTable.Col
          label="resources.submissions.fields.candidate"
          render={(record) =>
            [record.first_name, record.last_name].filter(Boolean).join(" ")
          }
        />
        <DataTable.Col
          source="job_title"
          label="resources.submissions.fields.job_title"
        />
        <DataTable.Col
          source="company_name"
          label="resources.submissions.fields.company_name"
        />
        <DataTable.Col
          source="stage_name"
          label="resources.submissions.fields.stage_name"
        />
        <DataTable.Col
          source="submitted_by_name"
          label="resources.submissions.fields.submitted_by"
        />
      </DataTable>
    </List>
  );
};
