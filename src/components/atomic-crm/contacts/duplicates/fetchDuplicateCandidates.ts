import type { DataProvider } from "ra-core";

import type { Contact } from "../../types";

// PostgREST returns at most 1000 rows per request (supabase/config.toml max_rows)
const PAGE_SIZE = 1000;

/**
 * Every contact, to compare a new candidate against. Phone numbers are
 * compared on their digits, which no database filter can do on the
 * formatted numbers, so the comparison runs in the browser.
 * POC trade-off: fine for a talent pool of a few thousand records; a larger
 * one would need a server-side lookup on normalized keys.
 */
export const fetchDuplicateCandidates = async (
  dataProvider: DataProvider,
): Promise<Contact[]> => {
  const contacts: Contact[] = [];
  for (let page = 1; ; page++) {
    const { data, total } = await dataProvider.getList<Contact>("contacts", {
      filter: {},
      pagination: { page, perPage: PAGE_SIZE },
      sort: { field: "id", order: "ASC" },
    });
    contacts.push(...data);
    if (
      data.length < PAGE_SIZE ||
      (total != null && contacts.length >= total)
    ) {
      return contacts;
    }
  }
};
