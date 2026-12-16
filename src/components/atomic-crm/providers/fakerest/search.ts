import type { DataProvider, Identifier } from "ra-core";

import type {
  CandidateIdAlias,
  Company,
  Contact,
  ContactNote,
  Job,
  SearchResourceName,
  SearchResult,
  Task,
} from "../../types";
import {
  DESKTOP_SEARCH_RESOURCES,
  getSearchTerms,
  matchesAllTerms,
} from "../../search/searchModel";

const DEFAULT_MAX_RESULTS = 50;
const TITLE_LENGTH = 200;

const getAll = async <T>(
  dataProvider: DataProvider,
  resource: string,
): Promise<T[]> => {
  const { data } = await dataProvider.getList<any>(resource, {
    filter: {},
    pagination: { page: 1, perPage: Number.MAX_SAFE_INTEGER },
    sort: { field: "id", order: "ASC" },
  });
  return data as T[];
};

const contactName = (contact: Pick<Contact, "first_name" | "last_name">) =>
  [contact.first_name, contact.last_name].filter(Boolean).join(" ");

// Same fields, same separator as the `content` column of `global_search`.
const joinFields = (...values: (string | null | undefined)[]) =>
  values.filter(Boolean).join(" · ") || null;

const attachmentTitles = (note: ContactNote) =>
  note.attachments?.map((attachment) => attachment.title).join(" ");

/**
 * A result, plus the text its table's `fts` column indexes in Postgres, and
 * the record's name for the resources that have one.
 */
type Candidate = { result: SearchResult; document: string; name?: string };

type RankedResult = { result: SearchResult; isNameMatch: boolean };

const byNameMatchThenDateDesc = (a: RankedResult, b: RankedResult) =>
  Number(b.isNameMatch) - Number(a.isNameMatch) ||
  (b.result.date ?? "").localeCompare(a.result.date ?? "");

/**
 * Emulates the `global_search` database function for the FakeRest provider.
 *
 * It follows the same rules: the same fields per resource, every query word
 * must start a word of the record (accents and case ignored), open tasks
 * only, newest first, each resource's first `maxResults` matches.
 * Postgres ranks companies, contacts and jobs by relevance with `ts_rank`,
 * where the name weighs most: this approximates it by listing the records whose
 * name matches first.
 * It scans every record, which is fine for the in-browser demo data.
 */
export async function getSearchResults(
  dataProvider: DataProvider,
  query: string,
  resources: readonly SearchResourceName[] = DESKTOP_SEARCH_RESOURCES,
  maxResults = DEFAULT_MAX_RESULTS,
): Promise<SearchResult[]> {
  const terms = getSearchTerms(query);
  if (terms.length === 0) {
    return [];
  }

  const [companies, contacts, jobs, tasks, contactNotes, aliases] =
    await Promise.all([
      getAll<Company>(dataProvider, "companies"),
      getAll<Contact>(dataProvider, "contacts"),
      getAll<Job>(dataProvider, "jobs"),
      getAll<Task>(dataProvider, "tasks"),
      getAll<ContactNote>(dataProvider, "contact_notes"),
      getAll<CandidateIdAlias>(dataProvider, "candidate_id_aliases"),
    ]);
  const aliasesByContact = new Map<Identifier, string[]>();
  for (const { contact_id, alias_code } of aliases) {
    aliasesByContact.set(contact_id, [
      ...(aliasesByContact.get(contact_id) ?? []),
      alias_code,
    ]);
  }

  const companiesById = new Map<Identifier, Company>(
    companies.map((company) => [company.id, company]),
  );
  const contactsById = new Map<Identifier, Contact>(
    contacts.map((contact) => [contact.id, contact]),
  );
  const companyName = (id: Identifier | null | undefined) =>
    id != null ? (companiesById.get(id)?.name ?? null) : null;
  const contactLabel = (id: Identifier) => {
    const contact = contactsById.get(id);
    return contact ? contactName(contact) : null;
  };

  const candidates: Record<SearchResourceName, () => Candidate[]> = {
    companies: () =>
      companies.map((company) => {
        const content = joinFields(
          company.sector,
          company.description,
          company.website,
          company.phone_number,
          company.zipcode,
          company.city,
          company.state_abbr,
        );
        return {
          document: [company.name, content].join(" "),
          name: company.name,
          result: {
            resource: "companies",
            record_id: company.id,
            title: company.name,
            subtitle: company.sector ?? null,
            contact_id: null,
            job_id: null,
            date: company.created_at ?? null,
            content,
          },
        };
      }),
    contacts: () =>
      contacts.map((contact) => {
        const content = joinFields(
          contact.candidate_code,
          ...(aliasesByContact.get(contact.id) ?? []),
          contact.document_number,
          contact.title,
          contact.background,
          contact.email_jsonb?.map(({ email }) => email).join(" "),
          contact.phone_jsonb?.map(({ number }) => number).join(" "),
          contact.current_company,
          contact.location,
          ...(contact.skills ?? []),
          contact.resume_text,
        );
        return {
          document: [contact.first_name, contact.last_name, content].join(" "),
          name: contactName(contact),
          result: {
            resource: "contacts",
            record_id: contact.id,
            title: contactName(contact),
            subtitle: companyName(contact.company_id),
            contact_id: contact.id,
            job_id: null,
            date: contact.first_seen ?? null,
            content,
          },
        };
      }),
    jobs: () =>
      jobs.map((job) => {
        const content = joinFields(
          job.position_code,
          job.location,
          job.description,
          ...(job.skills ?? []),
        );
        return {
          document: [job.title, content].join(" "),
          name: job.title,
          result: {
            resource: "jobs",
            record_id: job.id,
            title: job.title,
            subtitle: companyName(job.company_id),
            contact_id: null,
            job_id: job.id,
            date: job.created_at ?? null,
            content,
          },
        };
      }),
    tasks: () =>
      tasks
        .filter((task) => !task.done_date)
        .map((task) => {
          const content = joinFields(task.text, task.type);
          return {
            document: content ?? "",
            result: {
              resource: "tasks",
              record_id: task.id,
              title: task.text?.slice(0, TITLE_LENGTH) ?? null,
              subtitle: contactLabel(task.contact_id),
              contact_id: task.contact_id,
              job_id: null,
              date: task.created_at ?? null,
              content,
            },
          };
        }),
    contact_notes: () =>
      contactNotes.map((note) => {
        const content = joinFields(note.text, attachmentTitles(note));
        return {
          document: content ?? "",
          result: {
            resource: "contact_notes",
            record_id: note.id,
            title: note.text?.slice(0, TITLE_LENGTH) ?? null,
            subtitle: contactLabel(note.contact_id),
            contact_id: note.contact_id,
            job_id: null,
            date: note.date ?? null,
            content,
          },
        };
      }),
  };

  return resources
    .flatMap((resource) =>
      candidates[resource]()
        .filter(({ document }) => matchesAllTerms(document, terms))
        .map(({ result, name }) => ({
          result,
          isNameMatch: name != null && matchesAllTerms(name, terms),
        }))
        .sort(byNameMatchThenDateDesc)
        .slice(0, maxResults),
    )
    .sort(byNameMatchThenDateDesc)
    .map(({ result }) => result);
}
