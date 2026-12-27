/**
 * Field rules of a public application (story #78), used by the apply function
 * and by the form, so both refuse the same values. No dependencies.
 */

const MIN_AGE_YEARS = 14;
const MAX_AGE_YEARS = 100;
const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 200;
const MAX_EMAIL_LENGTH = 254;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9 ()\-.]{7,24}$/;
const DOCUMENT_PATTERN = /^[\p{L}\p{N} \-/]{3,40}$/u;
// no control characters, and no spreadsheet formula as a name
// eslint-disable-next-line no-control-regex
const UNSAFE_NAME_PATTERN = /^[=+\-@]|[\u0000-\u001f\u007f]/;

export const APPLICANT_FIELDS = [
  "full_name",
  "date_of_birth",
  "phone",
  "country",
  "document_number",
  "email",
  "consent",
] as const;
export type ApplicantField = (typeof APPLICANT_FIELDS)[number];
export type FieldErrorCode = "required" | "invalid";
export type FieldErrors = Partial<Record<ApplicantField, FieldErrorCode>>;

/** A trimmed answer cut to its longest accepted length, null when empty */
export const readText = (value: unknown, max: number): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().slice(0, max);
  return trimmed === "" ? null : trimmed;
};

const isRealDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

const ageInYears = (birth: string, today: Date) => {
  const date = new Date(`${birth}T00:00:00Z`);
  let age = today.getUTCFullYear() - date.getUTCFullYear();
  const beforeBirthday =
    today.getUTCMonth() < date.getUTCMonth() ||
    (today.getUTCMonth() === date.getUTCMonth() &&
      today.getUTCDate() < date.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
};

const isWorkingAge = (birth: string, today: Date) => {
  if (!isRealDate(birth)) return false;
  const age = ageInYears(birth, today);
  return age >= MIN_AGE_YEARS && age <= MAX_AGE_YEARS;
};

/** Reads the applicant's answers and names every refused field */
export const readApplicant = (
  input: Record<string, unknown>,
  today: Date = new Date(),
) => {
  const errors: FieldErrors = {};
  // Answers are read one character past their limit, so that an over-long one
  // is refused rather than saved cut off
  const check = (
    field: ApplicantField,
    value: string | null,
    isValid: (value: string) => boolean,
  ) => {
    if (value === null) errors[field] = "required";
    else if (!isValid(value)) errors[field] = "invalid";
  };

  const fullName = readText(input.full_name, MAX_NAME_LENGTH + 1);
  check(
    "full_name",
    fullName,
    (name) =>
      name.length >= MIN_NAME_LENGTH &&
      name.length <= MAX_NAME_LENGTH &&
      !UNSAFE_NAME_PATTERN.test(name),
  );

  const dateOfBirth = readText(input.date_of_birth, 10);
  check("date_of_birth", dateOfBirth, (date) => isWorkingAge(date, today));

  const phone = readText(input.phone, 25);
  check("phone", phone, (value) => PHONE_PATTERN.test(value));

  const isUkrainian = input.citizenship === "UA";
  const country = readText(input.country, 2)?.toUpperCase() ?? null;
  if (!isUkrainian) {
    check("country", country, (code) => /^[A-Z]{2}$/.test(code));
  }

  const documentNumber = readText(input.document_number, 41);
  check("document_number", documentNumber, (value) =>
    DOCUMENT_PATTERN.test(value),
  );

  const email = readText(input.email, MAX_EMAIL_LENGTH + 1);
  if (
    email &&
    (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email))
  ) {
    errors.email = "invalid";
  }

  if (input.consent !== true) errors.consent = "required";

  return {
    errors,
    values: {
      fullName,
      dateOfBirth,
      phone,
      isUkrainian,
      country,
      documentNumber,
      email,
    },
  };
};
