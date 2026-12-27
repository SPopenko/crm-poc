import type { Exporter } from "ra-core";

import { downloadSafeCsv } from "@/lib/csv";

import type { Candidate, StaffMember, Tag } from "../types";

type ExportedCandidate = Record<string, string | undefined>;

const joinList = (items: string[] | undefined) =>
  items?.length ? items.join(", ") : undefined;

/**
 * One CSV row per candidate: the v1.1 candidate fields only. Column names
 * match the Candidates CSV import, so a file can be re-imported.
 */
export const toExportedCandidate = (
  candidate: Candidate,
  staff: Record<string, StaffMember>,
  tags: Record<string, Tag>,
): ExportedCandidate => {
  const email = (type: string) =>
    candidate.email_jsonb?.find((item) => item?.type === type)?.email;
  const phone = (type: string) =>
    candidate.phone_jsonb?.find((item) => item?.type === type)?.number;
  const recruiter =
    candidate.staff_id != null ? staff[candidate.staff_id] : undefined;
  return {
    candidate_id: candidate.candidate_code ?? undefined,
    first_name: candidate.first_name,
    last_name: candidate.last_name,
    gender: candidate.gender,
    pronouns: candidate.pronouns ?? undefined,
    date_of_birth: candidate.date_of_birth ?? undefined,
    citizenship: candidate.citizenship ?? undefined,
    document_type: candidate.document_type ?? undefined,
    document_number: candidate.document_number ?? undefined,
    civilian_job: candidate.civilian_job ?? undefined,
    city: candidate.city ?? undefined,
    location: candidate.location ?? undefined,
    current_company: candidate.current_company ?? undefined,
    skills: joinList(candidate.skills),
    available_from: candidate.available_from ?? undefined,
    status: candidate.status,
    source: candidate.source ?? undefined,
    tags: joinList(
      (candidate.tags ?? []).map((tagId) => tags[tagId]?.name).filter(Boolean),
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
    background: candidate.background || undefined,
    consent_legal_basis: candidate.consent_legal_basis ?? undefined,
    consent_date: candidate.consent_date ?? undefined,
    consent_source: candidate.consent_source ?? undefined,
  };
};

export const candidatesExporter: Exporter<Candidate> = async (
  records,
  fetchRelatedRecords,
) => {
  const staff = await fetchRelatedRecords<StaffMember>(
    records,
    "staff_id",
    "staff",
  );
  const tags = await fetchRelatedRecords<Tag>(records, "tags", "tags");
  const rows = records.map((candidate) =>
    toExportedCandidate(candidate, staff, tags),
  );
  return downloadSafeCsv(rows, "candidates");
};
