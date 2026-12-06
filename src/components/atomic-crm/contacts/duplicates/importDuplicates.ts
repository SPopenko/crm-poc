import type { DataProvider } from "ra-core";

import type { Contact } from "../../types";
import { type DuplicateProbe, findDuplicateMatches } from "./duplicateMatching";
import { fetchDuplicateCandidates } from "./fetchDuplicateCandidates";

/** Tag the CSV import puts on rows that look like an existing record */
export const POSSIBLE_DUPLICATE_TAG = "Possible duplicate";

const NEW_IMPORT_AFTER_MS = 30_000;

/**
 * Duplicate lookup for one CSV import: loads the existing contacts once, and
 * remembers every row it is asked about, so a person listed twice in the same
 * file is flagged too.
 */
export const createImportDuplicateChecker = (
  dataProvider: DataProvider,
  now: () => number = Date.now,
) => {
  let known: Promise<Contact[]> | null = null;
  let imported: Contact[] = [];
  let lastCheck = 0;
  return async (row: DuplicateProbe): Promise<boolean> => {
    // a pause longer than any gap between two batches means a new import:
    // reload, records may have been created or merged since
    if (now() - lastCheck > NEW_IMPORT_AFTER_MS) {
      known = null;
      imported = [];
    }
    lastCheck = now();
    known ??= fetchDuplicateCandidates(dataProvider);
    const existing = await known;
    const isDuplicate =
      findDuplicateMatches(row, [...existing, ...imported]).length > 0;
    imported.push({ ...row, id: `import-${imported.length}` } as Contact);
    return isDuplicate;
  };
};
