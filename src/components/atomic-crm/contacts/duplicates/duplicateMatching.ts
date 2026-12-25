import type { Identifier } from "ra-core";

import type { Contact } from "../../types";

/**
 * The ONE duplicate rule for candidates: two records are possible duplicates
 * when they share an identity document number (passport or ID) or a phone
 * number. Every caller (edit flag, CSV import, JSON import, the merge dialog)
 * goes through `findDuplicateMatches`.
 */

export type DuplicateReason = "document" | "phone";

export type DuplicateProbe = Pick<
  Partial<Contact>,
  "document_number" | "phone_jsonb"
>;

export interface DuplicateMatch {
  contact: Contact;
  reasons: DuplicateReason[];
}

// Shorter numbers (extensions, partial input) would match too much
const MIN_PHONE_DIGITS = 7;
// Compare national numbers: "+44 20 7946 0958" and "020 7946 0958" match
const PHONE_SUFFIX_DIGITS = 9;
const MIN_DOCUMENT_CHARS = 4;

export const normalizePhone = (phone?: string | null): string => {
  const digits = typeof phone === "string" ? phone.replace(/\D/g, "") : "";
  return digits.length < MIN_PHONE_DIGITS
    ? ""
    : digits.slice(-PHONE_SUFFIX_DIGITS);
};

/** "ab 123-456" and "AB123456" are the same document number */
export const normalizeDocumentNumber = (value?: string | null): string => {
  const normalized = (value ?? "").toUpperCase().replace(/[^\p{L}\p{N}]/gu, "");
  return normalized.length < MIN_DOCUMENT_CHARS ? "" : normalized;
};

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

export const findDuplicateMatches = (
  probe: DuplicateProbe,
  contacts: Contact[],
  excludeId?: Identifier,
): DuplicateMatch[] => {
  const seen = new Set<string>();
  return contacts.flatMap((contact) => {
    const key = String(contact.id);
    if (seen.has(key) || (excludeId != null && key === String(excludeId))) {
      return [];
    }
    seen.add(key);
    const reasons = getDuplicateReasons(probe, contact);
    return reasons.length ? [{ contact, reasons }] : [];
  });
};
