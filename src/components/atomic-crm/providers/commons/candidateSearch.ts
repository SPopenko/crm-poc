import type { DataProvider, GetListParams, Identifier } from "ra-core";

import { getSearchTerms, getSnippet } from "../../search/searchModel";
import type { Candidate, SearchResourceName, SearchResult } from "../../types";

/**
 * Filter key of the candidates list search box. Unlike `q` (name lookups in
 * autocompletes), it runs the full-text search: names, titles, current
 * company, skills, locations, resume text and the candidate's notes.
 */
export const CANDIDATE_SEARCH_FILTER = "search";

/** Most matches per searched resource (global_search caps it at 200) */
export const CANDIDATE_SEARCH_MAX_RESULTS = 200;

const SEARCHED_RESOURCES: readonly SearchResourceName[] = [
  "candidates",
  "candidate_notes",
];

/** A candidates list row: found through a note, it carries the excerpt */
export type CandidateListRecord = Candidate & { search_snippet?: string };

// No id is negative: an empty match list still yields a valid `in` filter
const NO_MATCH = "(-1)";

type GlobalSearch = (
  query: string,
  resources: readonly SearchResourceName[],
  maxResults: number,
) => Promise<SearchResult[]>;

export interface CandidateSearchMatches {
  ids: Identifier[];
  /** Note excerpt for the candidates found only through one of their notes */
  noteSnippets: Map<string, string>;
}

/** Turns global search results into the matching candidate ids. */
export const getCandidateSearchMatches = (
  results: SearchResult[],
  query: string,
): CandidateSearchMatches => {
  const terms = getSearchTerms(query);
  const candidateIds = new Set(
    results
      .filter((result) => result.resource === "candidates")
      .map((result) => String(result.record_id)),
  );
  const ids = new Map<string, Identifier>();
  const noteSnippets = new Map<string, string>();
  for (const result of results) {
    const id = result.resource === "candidates" ? result.record_id : null;
    const noteCandidateId =
      result.resource === "candidate_notes" ? result.candidate_id : null;
    if (id != null) {
      ids.set(String(id), id);
    }
    if (noteCandidateId != null) {
      const key = String(noteCandidateId);
      ids.set(key, noteCandidateId);
      if (!candidateIds.has(key) && !noteSnippets.has(key) && result.content) {
        noteSnippets.set(
          key,
          getSnippet("", result.content, terms) ?? result.content,
        );
      }
    }
  }
  return { ids: [...ids.values()], noteSnippets };
};

/** A candidate ID or a fragment of one: no spaces, e.g. "UA-1045" or "000318" */
const looksLikeCandidateCode = (query: string) =>
  /^[a-z0-9-]{3,}$/i.test(query);

const findCandidatesByCode = async (
  dataProvider: DataProvider,
  query: string,
): Promise<Identifier[]> => {
  const code = query.trim();
  if (!looksLikeCandidateCode(code)) return [];
  const wanted = code.toLowerCase();
  const [{ data }, { data: aliases }, { data: applicants }] = await Promise.all(
    [
      dataProvider.getList("candidates", {
        filter: { "candidate_code@ilike": code },
        pagination: { page: 1, perPage: CANDIDATE_SEARCH_MAX_RESULTS },
        sort: { field: "id", order: "ASC" },
      }),
      // the ID of a merged-away record still opens the record that was kept
      dataProvider.getList("candidate_id_aliases", {
        filter: { "alias_code@ilike": code },
        pagination: { page: 1, perPage: CANDIDATE_SEARCH_MAX_RESULTS },
        sort: { field: "alias_code", order: "ASC" },
      }),
      // the number the public form gave the applicant
      /^a-/i.test(code)
        ? dataProvider.getList("candidates", {
            filter: { "intake->>reference@ilike": code },
            pagination: { page: 1, perPage: CANDIDATE_SEARCH_MAX_RESULTS },
            sort: { field: "id", order: "ASC" },
          })
        : { data: [] },
    ],
  );
  // FakeRest also matches records that have no ID: keep the real matches
  return [
    ...applicants
      .filter((record) =>
        String(record.intake?.reference ?? "")
          .toLowerCase()
          .includes(wanted),
      )
      .map((record) => record.id),
    ...data
      .filter((record) =>
        String(record.candidate_code ?? "")
          .toLowerCase()
          .includes(wanted),
      )
      .map((record) => record.id),
    ...aliases
      .filter((alias) =>
        String(alias.alias_code ?? "")
          .toLowerCase()
          .includes(wanted),
      )
      .map((alias) => alias.candidate_id),
  ];
};

/**
 * Adds the candidates full-text search to `getList("candidates")`: the
 * `search` filter is resolved with `globalSearch` (the same Postgres search
 * the header uses, emulated in FakeRest) into an `id@in` filter, so it
 * combines with every other filter, sort and pagination. Rows found through
 * a note carry `search_snippet`.
 */
export const withCandidateSearch = <T extends DataProvider>(
  dataProvider: T & { globalSearch: GlobalSearch },
): T => ({
  ...dataProvider,
  async getList(resource: string, params: GetListParams) {
    const query = params.filter?.[CANDIDATE_SEARCH_FILTER];
    if (resource !== "candidates" || typeof query !== "string") {
      return dataProvider.getList(resource, params);
    }
    const { [CANDIDATE_SEARCH_FILTER]: _search, ...filter } = params.filter;
    if (!query.trim()) {
      return dataProvider.getList(resource, { ...params, filter });
    }
    const results = await dataProvider.globalSearch(
      query,
      SEARCHED_RESOURCES,
      CANDIDATE_SEARCH_MAX_RESULTS,
    );
    const { ids, noteSnippets } = getCandidateSearchMatches(results, query);
    // The permanent ID (UA-104552-c) is not part of the full-text index
    const codeMatches = await findCandidatesByCode(dataProvider, query);
    for (const id of codeMatches) {
      if (!ids.some((known) => String(known) === String(id))) ids.push(id);
    }
    const response = await dataProvider.getList(resource, {
      ...params,
      filter: {
        ...filter,
        "id@in": ids.length ? `(${ids.join(",")})` : NO_MATCH,
      },
    });
    return {
      ...response,
      data: response.data.map((record) => {
        const snippet = noteSnippets.get(String(record.id));
        return snippet ? { ...record, search_snippet: snippet } : record;
      }),
    };
  },
});
