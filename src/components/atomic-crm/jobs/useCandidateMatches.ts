import { useQuery } from "@tanstack/react-query";
import { useDataProvider } from "ra-core";

import { CANDIDATE_SEARCH_FILTER } from "../providers/commons/candidateSearch";
import type { Contact, Tag } from "../types";

/**
 * Candidates for the "Add candidates" dialog. The database does the matching
 * (name, ID, phone, skill, tag), so no candidate is out of reach however many
 * there are.
 */
export const useCandidateMatches = (
  search: string,
  tags: Tag[] | undefined,
  limit: number,
) => {
  const dataProvider = useDataProvider();
  const query = search.trim();
  const tagIds = query
    ? (tags ?? [])
        .filter((tag) => tag.name.toLowerCase().includes(query.toLowerCase()))
        .map((tag) => tag.id)
    : [];

  return useQuery({
    queryKey: ["contacts", "candidateMatches", query, tagIds, limit],
    placeholderData: (previous) => previous,
    queryFn: async () => {
      const filters: Record<string, unknown>[] = query
        ? [
            { [CANDIDATE_SEARCH_FILTER]: query },
            // part of a phone number, which the word search does not find
            ...(/\d/.test(query) ? [{ "phone_fts@ilike": query }] : []),
            ...tagIds.map((id) => ({ "tags@cs": `{${id}}` })),
          ]
        : [{}];
      const responses = await Promise.all(
        filters.map((filter) =>
          dataProvider.getList<Contact>("contacts", {
            filter: { ...filter, contact_type: "candidate" },
            pagination: { page: 1, perPage: limit + 1 },
            sort: { field: "last_name", order: "ASC" },
          }),
        ),
      );
      const unique = new Map(
        responses.flatMap(({ data }) =>
          data.map((contact) => [String(contact.id), contact] as const),
        ),
      );
      const matches = [...unique.values()];
      // keeps "there are more" true when one query alone was cut
      const total = Math.max(
        matches.length,
        ...responses.map((response) => response.total ?? 0),
      );
      return { matches, total };
    },
  });
};
