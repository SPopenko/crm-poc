import type { Identifier } from "ra-core";

import {
  normalizeDocumentNumber,
  normalizePhone,
} from "../../../../../supabase/functions/_shared/samePerson";
import type { Candidate } from "../../types";

/**
 * The ONE duplicate rule for candidates: two records are possible duplicates
 * when they share an identity document number (passport or ID) or a phone
 * number. Every caller (edit flag, CSV import, JSON import, the merge dialog)
 * goes through `findDuplicateMatches`.
 */

export type DuplicateReason = "document" | "phone";

export type DuplicateProbe = Pick<
  Partial<Candidate>,
  "document_number" | "phone_jsonb"
>;

export interface DuplicateMatch {
  candidate: Candidate;
  reasons: DuplicateReason[];
}

export { normalizeDocumentNumber, normalizePhone };

const phonesOf = (record: DuplicateProbe): string[] =>
  (Array.isArray(record.phone_jsonb) ? record.phone_jsonb : [])
    .map((phone) => normalizePhone(phone?.number))
    .filter(Boolean);

/** Why `existing` may be the same person as `probe` (empty: it is not) */
export const getDuplicateReasons = (
  probe: DuplicateProbe,
  existing: DuplicateProbe,
): DuplicateReason[] => {
  const reasons: DuplicateReason[] = [];
  const document = normalizeDocumentNumber(probe.document_number);
  if (
    document &&
    document === normalizeDocumentNumber(existing.document_number)
  ) {
    reasons.push("document");
  }
  const existingPhones = phonesOf(existing);
  if (phonesOf(probe).some((phone) => existingPhones.includes(phone))) {
    reasons.push("phone");
  }
  return reasons;
};

const identifiersKey = (record: DuplicateProbe) =>
  [
    normalizeDocumentNumber(record.document_number),
    ...[...new Set(phonesOf(record))].sort(),
  ].join("|");

/** True when a save cannot change what `findDuplicateMatches` would find */
export const haveSameIdentifiers = (
  a: DuplicateProbe,
  b: DuplicateProbe,
): boolean => identifiersKey(a) === identifiersKey(b);

export const findDuplicateMatches = (
  probe: DuplicateProbe,
  candidates: Candidate[],
  excludeId?: Identifier,
): DuplicateMatch[] => {
  const seen = new Set<string>();
  return candidates.flatMap((candidate) => {
    const key = String(candidate.id);
    if (seen.has(key) || (excludeId != null && key === String(excludeId))) {
      return [];
    }
    seen.add(key);
    const reasons = getDuplicateReasons(probe, candidate);
    return reasons.length ? [{ candidate, reasons }] : [];
  });
};
