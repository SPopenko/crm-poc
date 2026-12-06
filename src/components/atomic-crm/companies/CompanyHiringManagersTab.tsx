import { useGetList, useRecordContext, useTranslate } from "ra-core";
import { DataTable } from "@/components/admin/data-table";
import { ReferenceManyField } from "@/components/admin/reference-many-field";

import type { Company, Contact, JobSummary } from "../types";
import { AddHiringManagerButton } from "./AddHiringManagerButton";

const MAX_CLIENT_JOBS = 500;

/** Titles of the client's jobs, grouped by hiring manager id */
const useJobsByHiringManager = (company?: Company) => {
  const { data = [] } = useGetList<JobSummary>(
    "jobs_summary",
    {
      filter: { company_id: company?.id },
      pagination: { page: 1, perPage: MAX_CLIENT_JOBS },
      sort: { field: "title", order: "ASC" },
    },
    { enabled: company != null },
  );
  const jobsByManager = new Map<string, string[]>();
  for (const job of data) {
    if (job.hiring_manager_id == null) continue;
    const key = String(job.hiring_manager_id);
    jobsByManager.set(key, [...(jobsByManager.get(key) ?? []), job.title]);
  }
  return jobsByManager;
};

/** The client's contacts of type client_contact, with the jobs they own */
export const CompanyHiringManagersTab = () => {
  const translate = useTranslate();
  const company = useRecordContext<Company>();
  const jobsByManager = useJobsByHiringManager(company);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-end">
        <AddHiringManagerButton />
      </div>
      <ReferenceManyField
        reference="contacts"
        target="company_id"
        filter={{ contact_type: "client_contact" }}
        sort={{ field: "last_name", order: "ASC" }}
        perPage={100}
        empty={
          <p className="text-sm text-muted-foreground py-4">
            {translate("resources.companies.empty_hiring_managers", {
              _: "No hiring managers yet.",
            })}
          </p>
        }
      >
        <DataTable<Contact>
          rowClick={(id) => `/contacts/${id}/show`}
          bulkActionButtons={false}
        >
          <DataTable.Col<Contact>
            source="last_name"
            label={translate("resources.companies.fields.contact_name", {
              _: "Name",
            })}
            render={(contact) => `${contact.first_name} ${contact.last_name}`}
          />
          <DataTable.Col<Contact>
            source="title"
            label="resources.contacts.fields.title"
          />
          <DataTable.Col<Contact>
            label={translate("resources.companies.fields.email", {
              _: "Email",
            })}
            render={(contact) =>
              contact.email_jsonb?.map(({ email }) => email).join(", ")
            }
          />
          <DataTable.Col<Contact>
            label={translate("resources.companies.fields.phone", {
              _: "Phone",
            })}
            render={(contact) =>
              contact.phone_jsonb?.map(({ number }) => number).join(", ")
            }
          />
          <DataTable.Col<Contact>
            label={translate("resources.companies.fields.owned_jobs", {
              _: "Jobs",
            })}
            render={(contact) =>
              jobsByManager.get(String(contact.id))?.join(", ") ?? ""
            }
          />
        </DataTable>
      </ReferenceManyField>
    </div>
  );
};
