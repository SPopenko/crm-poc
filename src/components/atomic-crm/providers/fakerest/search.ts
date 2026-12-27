import type { DataProvider, Identifier } from "ra-core";

import type {
  CandidateIdAlias,
  Unit,
  Candidate,
  CandidateNote,
  Vacancy,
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

const candidateName = (
  candidate: Pick<Candidate, "first_name" | "last_name">,
) => [candidate.first_name, candidate.last_name].filter(Boolean).join(" ");

// Same fields, same separator as the `content` column of `global_search`.
const joinFields = (...values: (string | null | undefined)[]) =>
  values.filter(Boolean).join(" · ") || null;

const attachmentTitles = (note: CandidateNote) =>
  note.attachments?.map((attachment) => attachment.title).join(" ");

/**
 * A result, plus the text its table's `fts` column indexes in Postgres, and
 * the record's name for the resources that have one.
 */
type Match = { result: SearchResult; document: string; name?: string };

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
 * Postgres ranks units, candidates and vacancies by relevance with `ts_rank`,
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

  const [units, candidates, vacancies, tasks, candidateNotes, aliases] =
    await Promise.all([
      getAll<Unit>(dataProvider, "units"),
      getAll<Candidate>(dataProvider, "candidates"),
      getAll<Vacancy>(dataProvider, "vacancies"),
      getAll<Task>(dataProvider, "tasks"),
      getAll<CandidateNote>(dataProvider, "candidate_notes"),
      getAll<CandidateIdAlias>(dataProvider, "candidate_id_aliases"),
    ]);
  const aliasesByCandidate = new Map<Identifier, string[]>();
  for (const { candidate_id, alias_code } of aliases) {
    aliasesByCandidate.set(candidate_id, [
      ...(aliasesByCandidate.get(candidate_id) ?? []),
      alias_code,
    ]);
  }

  const unitsById = new Map<Identifier, Unit>(
    units.map((unit) => [unit.id, unit]),
  );
  const candidatesById = new Map<Identifier, Candidate>(
    candidates.map((candidate) => [candidate.id, candidate]),
  );
  const unitName = (id: Identifier | null | undefined) =>
    id != null ? (unitsById.get(id)?.name ?? null) : null;
  const candidateLabel = (id: Identifier) => {
    const candidate = candidatesById.get(id);
    return candidate ? candidateName(candidate) : null;
  };

  const matchers: Record<SearchResourceName, () => Match[]> = {
    units: () =>
      units.map((unit) => {
        const content = joinFields(
          unit.description,
          unit.website,
          unit.phone_number,
          unit.city,
        );
        return {
          document: [unit.name, content].join(" "),
          name: unit.name,
          result: {
            resource: "units",
            record_id: unit.id,
            title: unit.name,
            subtitle: unit.city ?? null,
            candidate_id: null,
            vacancy_id: null,
            date: unit.created_at ?? null,
            content,
          },
        };
      }),
    candidates: () =>
      candidates.map((candidate) => {
        const content = joinFields(
          candidate.candidate_code,
          ...(aliasesByCandidate.get(candidate.id) ?? []),
          candidate.document_number,
          candidate.title,
          candidate.background,
          candidate.email_jsonb?.map(({ email }) => email).join(" "),
          candidate.phone_jsonb?.map(({ number }) => number).join(" "),
          candidate.current_company,
          candidate.location,
          candidate.city,
          candidate.civilian_job,
          ...(candidate.skills ?? []),
          candidate.resume_text,
        );
        return {
          document: [candidate.first_name, candidate.last_name, content].join(
            " ",
          ),
          name: candidateName(candidate),
          result: {
            resource: "candidates",
            record_id: candidate.id,
            title: candidateName(candidate),
            subtitle: candidate.current_company ?? null,
            candidate_id: candidate.id,
            vacancy_id: null,
            date: candidate.first_seen ?? null,
            content,
          },
        };
      }),
    vacancies: () =>
      vacancies.map((vacancy) => {
        const content = joinFields(
          vacancy.position_code,
          vacancy.location,
          vacancy.description,
          ...(vacancy.skills ?? []),
        );
        return {
          document: [vacancy.title, content].join(" "),
          name: vacancy.title,
          result: {
            resource: "vacancies",
            record_id: vacancy.id,
            title: vacancy.title,
            subtitle: unitName(vacancy.unit_id),
            candidate_id: null,
            vacancy_id: vacancy.id,
            date: vacancy.created_at ?? null,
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
              subtitle: candidateLabel(task.candidate_id),
              candidate_id: task.candidate_id,
              vacancy_id: null,
              date: task.created_at ?? null,
              content,
            },
          };
        }),
    candidate_notes: () =>
      candidateNotes.map((note) => {
        const content = joinFields(note.text, attachmentTitles(note));
        return {
          document: content ?? "",
          result: {
            resource: "candidate_notes",
            record_id: note.id,
            title: note.text?.slice(0, TITLE_LENGTH) ?? null,
            subtitle: candidateLabel(note.candidate_id),
            candidate_id: note.candidate_id,
            vacancy_id: null,
            date: note.date ?? null,
            content,
          },
        };
      }),
  };

  return resources
    .flatMap((resource) =>
      matchers[resource]()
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
