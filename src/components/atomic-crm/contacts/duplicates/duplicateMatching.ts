import type { Identifier } from "ra-core";

import type { Contact } from "../../types";

/**
 * Duplicate detection rules for candidates (pure, shared by the create form
 * and the CSV import): two records are possible duplicates when they share an
 * email, a phone number (digits only), a LinkedIn profile, or the same full
 * name once accents, case and spacing are ignored.
 */

export type DuplicateReason = "email" | "phone" | "linkedin" | "name";

export type DuplicateProbe = Pick<
  Partial<Contact>,
  "first_name" | "last_name" | "email_jsonb" | "phone_jsonb" | "linkedin_url"
>;

export interface DuplicateMatch {
  contact: Contact;
  reasons: DuplicateReason[];
}

// Shorter numbers (extensions, partial input) would match too much
const MIN_PHONE_DIGITS = 7;
// Compare national numbers: "+44 20 7946 0958" and "020 7946 0958" match
const PHONE_SUFFIX_DIGITS = 9;

export const normalizeEmail = (email?: string | null): string =>
  (email ?? "").trim().toLowerCase();

export const normalizePhone = (phone?: string | null): string => {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits.length < MIN_PHONE_DIGITS
    ? ""
    : digits.slice(-PHONE_SUFFIX_DIGITS);
};

/** linkedin.com/in/<handle>, whatever the protocol, subdomain or query */
export const normalizeLinkedIn = (url?: string | null): string =>
  (url ?? "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^[a-z]{2,3}\.linkedin\.com/, "linkedin.com")
    .replace(/^www\./, "")
    .replace(/[?#].*$/, "")
    .replace(/\/+$/, "");

export const normalizeName = (
  firstName?: string | null,
  lastName?: string | null,
): string =>
  [firstName, lastName]
    .join(" ")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const emailsOf = (record: DuplicateProbe): string[] =>
  (record.email_jsonb ?? [])
    .map(({ email }) => normalizeEmail(email))
    .filter(Boolean);

const phonesOf = (record: DuplicateProbe): string[] =>
  (record.phone_jsonb ?? [])
    .map(({ number }) => normalizePhone(number))
    .filter(Boolean);

const intersects = (a: string[], b: string[]) =>
  a.some((value) => b.includes(value));

/** Why `existing` may be the same person as `probe` (empty: it is not) */
export const getDuplicateReasons = (
  probe: DuplicateProbe,
  existing: DuplicateProbe,
): DuplicateReason[] => {
  const reasons: DuplicateReason[] = [];
  if (intersects(emailsOf(probe), emailsOf(existing))) reasons.push("email");
  if (intersects(phonesOf(probe), phonesOf(existing))) reasons.push("phone");
  const linkedIn = normalizeLinkedIn(probe.linkedin_url);
  if (linkedIn && linkedIn === normalizeLinkedIn(existing.linkedin_url)) {
    reasons.push("linkedin");
  }
  const name = normalizeName(probe.first_name, probe.last_name);
  // a first name alone is too common to flag
  if (
    name.includes(" ") &&
    name === normalizeName(existing.first_name, existing.last_name)
  ) {
    reasons.push("name");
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

/** Whether the probe has anything to compare on */
export const hasDuplicateKeys = (probe: DuplicateProbe): boolean =>
  emailsOf(probe).length > 0 ||
  phonesOf(probe).length > 0 ||
  !!normalizeLinkedIn(probe.linkedin_url) ||
  normalizeName(probe.first_name, probe.last_name).includes(" ");
