import type { Identifier } from "ra-core";

import { getSearchTerms, getSnippet } from "../../search/searchModel";
import type { Candidate, SearchResourceName, SearchResult } from "../../types";

/**
 * Filter key of the candidates list search box. Unlike `q` (name lookups in
 * autocompletes), it runs the full-text search: names, titles, current
 * company, skills, locations, resume text and the candidate's notes.
 */
export const CANDIDATE_SEARCH_FILTER = "search";

export const SEARCHED_RESOURCES: readonly SearchResourceName[] = [
  "candidates",
  "candidate_notes",
];

/** A candidates list row: found through a note, it carries the excerpt */
export type CandidateListRecord = Candidate & { search_snippet?: string };

export type GlobalSearch = (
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

/** Adds its note excerpt to each candidate found through a note */
export const withNoteSnippets = <T extends { id: Identifier }>(
  records: T[],
  noteSnippets: Map<string, string>,
): (T & { search_snippet?: string })[] =>
  records.map((record) => {
    const snippet = noteSnippets.get(String(record.id));
    return snippet ? { ...record, search_snippet: snippet } : record;
  });
