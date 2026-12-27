import type { DataProvider, GetListParams, GetListResult } from "ra-core";

import {
  CANDIDATE_SEARCH_FILTER,
  getCandidateSearchMatches,
  SEARCHED_RESOURCES,
  withNoteSnippets,
  type GlobalSearch,
} from "../commons/candidateSearch";

/** Most matches per searched resource that global_search returns */
const MAX_EXCERPTS = 200;

/**
 * The candidates list. A search runs in the database: PostgREST filters, sorts,
 * pages and counts the rows of `search_candidates` like those of the view.
 *
 * `globalSearch` is called only for the excerpts of the rows found through a
 * note. It returns the 200 newest matching notes: a row beyond that is listed
 * without an excerpt, and none is missing from the list.
 *
 * Takes a filter that already went through `toSafeFilter`: the search is added
 * as a raw parameter, which that function drops.
 */
export const getCandidatesList = async (
  baseDataProvider: DataProvider,
  globalSearch: GlobalSearch,
  params: GetListParams,
): Promise<GetListResult> => {
  // `query` is the function's argument: a filter of that name would clash
  const {
    [CANDIDATE_SEARCH_FILTER]: search,
    query: _query,
    ...filter
  } = params.filter;
  if (typeof search !== "string" || !search.trim()) {
    return baseDataProvider.getList("candidates_summary", {
      ...params,
      filter,
    });
  }
  const [response, results] = await Promise.all([
    baseDataProvider.getList("rpc/search_candidates", {
      ...params,
      // The leading space keeps PostgREST from reading text such as
      // "eq.driver" as an operator. The function trims it.
      filter: { ...filter, "query@": ` ${search}` },
    }),
    globalSearch(search, SEARCHED_RESOURCES, MAX_EXCERPTS),
  ]);
  const { noteSnippets } = getCandidateSearchMatches(results, search);
  return { ...response, data: withNoteSnippets(response.data, noteSnippets) };
};
