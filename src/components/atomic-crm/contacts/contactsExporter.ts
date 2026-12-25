import jsonExport from "jsonexport/dist";
import { downloadCSV, type Exporter } from "ra-core";

import type { Contact, Sale, Tag } from "../types";

type ExportedCandidate = Record<string, string | undefined>;

const joinList = (items: string[] | undefined) =>
  items?.length ? items.join(", ") : undefined;

/**
 * One CSV row per candidate: the v1.1 candidate fields only. Column names
 * match the Candidates CSV import, so a file can be re-imported.
 */
export const toExportedCandidate = (
  contact: Contact,
  sales: Record<string, Sale>,
  tags: Record<string, Tag>,
): ExportedCandidate => {
  const email = (type: string) =>
    contact.email_jsonb?.find((item) => item?.type === type)?.email;
  const phone = (type: string) =>
    contact.phone_jsonb?.find((item) => item?.type === type)?.number;
  const recruiter =
    contact.sales_id != null ? sales[contact.sales_id] : undefined;
  return {
    candidate_id: contact.candidate_code ?? undefined,
    first_name: contact.first_name,
    last_name: contact.last_name,
    gender: contact.gender,
    pronouns: contact.pronouns ?? undefined,
    date_of_birth: contact.date_of_birth ?? undefined,
    citizenship: contact.citizenship ?? undefined,
    document_type: contact.document_type ?? undefined,
    document_number: contact.document_number ?? undefined,
    civilian_job: contact.civilian_job ?? undefined,
    city: contact.city ?? undefined,
    location: contact.location ?? undefined,
    current_company: contact.current_company ?? undefined,
    skills: joinList(contact.skills),
    available_from: contact.available_from ?? undefined,
    status: contact.status,
    source: contact.source ?? undefined,
    tags: joinList(
      (contact.tags ?? []).map((tagId) => tags[tagId]?.name).filter(Boolean),
    ),
    recruiter: recruiter
      ? `${recruiter.first_name} ${recruiter.last_name}`
      : undefined,
    email_work: email("Work"),
    email_home: email("Home"),
    email_other: email("Other"),
    phone_work: phone("Work"),
    phone_home: phone("Home"),
    phone_other: phone("Other"),
    background: contact.background || undefined,
    consent_legal_basis: contact.consent_legal_basis ?? undefined,
    consent_date: contact.consent_date ?? undefined,
    consent_source: contact.consent_source ?? undefined,
  };
};

export const contactsExporter: Exporter<Contact> = async (
  records,
  fetchRelatedRecords,
) => {
  const sales = await fetchRelatedRecords<Sale>(records, "sales_id", "sales");
  const tags = await fetchRelatedRecords<Tag>(records, "tags", "tags");
  const rows = records.map((contact) =>
    toExportedCandidate(contact, sales, tags),
  );
  return jsonExport(rows, {}, (_err: unknown, csv: string) => {
    downloadCSV(csv, "candidates");
  });
};
