import type { DataProvider, GetListParams, Identifier } from "ra-core";

import {
  CANDIDATE_SEARCH_FILTER,
  getCandidateSearchMatches,
  SEARCHED_RESOURCES,
  withNoteSnippets,
  type GlobalSearch,
} from "../commons/candidateSearch";

// No id is negative: an empty match list still yields a valid `in` filter
const NO_MATCH = "(-1)";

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
        pagination: { page: 1, perPage: Number.MAX_SAFE_INTEGER },
        sort: { field: "id", order: "ASC" },
      }),
      // the ID of a merged-away record still opens the record that was kept
      dataProvider.getList("candidate_id_aliases", {
        filter: { "alias_code@ilike": code },
        pagination: { page: 1, perPage: Number.MAX_SAFE_INTEGER },
        sort: { field: "alias_code", order: "ASC" },
      }),
      // the number the public form gave the applicant
      /^a-/i.test(code)
        ? dataProvider.getList("candidates", {
            filter: { "intake->>reference@ilike": code },
            pagination: { page: 1, perPage: Number.MAX_SAFE_INTEGER },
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
 * Emulates the `search_candidates` database function: the `search` filter of
 * `getList("candidates")` is resolved into an `id@in` filter, so it combines
 * with every other filter, sort and pagination. Rows found through a note
 * carry `search_snippet`.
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
      Number.MAX_SAFE_INTEGER,
    );
    const { ids, noteSnippets } = getCandidateSearchMatches(results, query);
    // The permanent ID (UA-104552-c) is not part of the full-text index
    const codeMatches = await findCandidatesByCode(dataProvider, query);
    const known = new Set(ids.map(String));
    const allIds = [
      ...ids,
      ...codeMatches.filter((id) => !known.has(String(id))),
    ];
    const response = await dataProvider.getList(resource, {
      ...params,
      filter: {
        ...filter,
        "id@in": allIds.length ? `(${allIds.join(",")})` : NO_MATCH,
      },
    });
    return {
      ...response,
      data: withNoteSnippets(response.data, noteSnippets),
    };
  },
});
