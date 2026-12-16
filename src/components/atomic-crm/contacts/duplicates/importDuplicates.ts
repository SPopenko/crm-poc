import type { DataProvider } from "ra-core";

import type { Contact, Tag } from "../../types";
import { fetchRecordsWithCache } from "../../dataImport/fetchRecordsWithCache";
import { type DuplicateProbe, findDuplicateMatches } from "./duplicateMatching";
import { fetchDuplicateCandidates } from "./fetchDuplicateCandidates";

/** Tag put on records that share a document number or a phone with another */
export const POSSIBLE_DUPLICATE_TAG = "possible-duplicate";

const NEW_IMPORT_AFTER_MS = 30_000;

/**
 * Duplicate lookup for one import (CSV or JSON): loads the existing contacts
 * once, and remembers every row it is asked about, so a person listed twice
 * in the same file is flagged too.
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

/** Finds or creates the possible-duplicate tag, once per resolver */
export const createPossibleDuplicateTagResolver = (
  dataProvider: DataProvider,
) => {
  let tagId: Promise<Tag["id"] | undefined> | null = null;
  return () =>
    (tagId ??= fetchRecordsWithCache<Tag>(
      "tags",
      new Map<string, Tag>(),
      [POSSIBLE_DUPLICATE_TAG],
      (name) => ({ name, color: "#f9f9f9" }),
      dataProvider,
    ).then((tags) => tags.get(POSSIBLE_DUPLICATE_TAG)?.id));
};

/**
 * Edit transform: adds the possible-duplicate tag when the saved record
 * shares a document number or phone with another one. It never removes the
 * tag; a recruiter clears it by hand or by merging.
 */
export const flagPossibleDuplicate = async <
  T extends Pick<
    Contact,
    "id" | "tags" | "document_number" | "contact_type"
  > & {
    phone_jsonb?: Contact["phone_jsonb"] | null;
  },
>(
  dataProvider: DataProvider,
  record: T,
): Promise<T> => {
  const probe: DuplicateProbe = {
    document_number: record.document_number,
    phone_jsonb: record.phone_jsonb ?? undefined,
  };
  if (record.contact_type === "client_contact") return record;
  const candidates = await fetchDuplicateCandidates(dataProvider);
  if (findDuplicateMatches(probe, candidates, record.id).length === 0) {
    return record;
  }
  const tagId = await createPossibleDuplicateTagResolver(dataProvider)();
  if (tagId == null || (record.tags ?? []).includes(tagId)) return record;
  return { ...record, tags: [...(record.tags ?? []), tagId] };
};
