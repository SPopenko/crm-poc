import type { DataProvider, Identifier } from "ra-core";

import { POSSIBLE_DUPLICATE_TAG } from "../candidates/duplicates/importDuplicates";
import { fetchRecordsWithCache } from "../dataImport/fetchRecordsWithCache";
import { colors } from "../tags/colors";
import type { Tag } from "../types";

/**
 * Finds or creates tags by name for one import. Candidates are imported in
 * parallel, so the pending lookup of a name is shared: each name is looked up,
 * and if missing created, only once.
 */
export const createImportTagResolver = (dataProvider: DataProvider) => {
  const lookups = new Map<string, Promise<Identifier>>();

  const lookUp = async (name: string): Promise<Identifier> => {
    const tags = await fetchRecordsWithCache<Tag>(
      "tags",
      new Map<string, Tag>(),
      [name],
      () => ({
        name,
        color:
          name === POSSIBLE_DUPLICATE_TAG
            ? "#f9f9f9"
            : colors[Math.floor(Math.random() * colors.length)],
      }),
      dataProvider,
    );
    return tags.get(name)!.id;
  };

  /** `name` must be trimmed */
  return (name: string): Promise<Identifier> => {
    let lookup = lookups.get(name);
    if (!lookup) {
      lookup = lookUp(name).catch((error: unknown) => {
        // a failed lookup is not remembered: the next candidate tries again
        lookups.delete(name);
        throw error;
      });
      lookups.set(name, lookup);
    }
    return lookup;
  };
};
