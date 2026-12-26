/**
 * How candidate records are compared, shared by the app's duplicate rule and by
 * the merge permission: recruiters may merge two records only when they share a
 * document number, a phone or an email. Empty or partial values never match.
 */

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

const normalizeEmail = (email: unknown): string => {
  const normalized =
    typeof email === "string" ? email.trim().toLowerCase() : "";
  return normalized.includes("@") ? normalized : "";
};

export interface PersonIdentifiers {
  document_number?: string | null;
  phone_jsonb?: unknown;
  email_jsonb?: unknown;
}

const valuesOf = (
  list: unknown,
  key: string,
  normalize: (value: any) => string,
): string[] =>
  (Array.isArray(list) ? list : [])
    .map((item) => normalize(item?.[key]))
    .filter(Boolean);

const overlap = (a: string[], b: string[]) => a.some((v) => b.includes(v));

export const sharesIdentifier = (
  a: PersonIdentifiers,
  b: PersonIdentifiers,
): boolean => {
  const document = normalizeDocumentNumber(a.document_number);
  return (
    (document !== "" &&
      document === normalizeDocumentNumber(b.document_number)) ||
    overlap(
      valuesOf(a.phone_jsonb, "number", normalizePhone),
      valuesOf(b.phone_jsonb, "number", normalizePhone),
    ) ||
    overlap(
      valuesOf(a.email_jsonb, "email", normalizeEmail),
      valuesOf(b.email_jsonb, "email", normalizeEmail),
    )
  );
};
