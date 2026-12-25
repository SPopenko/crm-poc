/**
 * Validation of a public application (story #78). Pure, so it is unit tested.
 * Answers use language-neutral keys; the form language is only a stamp.
 */

export const FORM_LANGUAGES = ["uk", "en", "es", "pt"] as const;
export type FormLanguage = (typeof FORM_LANGUAGES)[number];

export interface ApplicationInput {
  vacancyId: number;
  fullName: string;
  dateOfBirth: string;
  phone: string;
  /** "UA" for Ukraine, otherwise the ISO 3166 alpha-2 code of the country */
  citizenship: string;
  documentNumber: string;
  email: string | null;
  preferredRole: string | null;
  hasRelevantExperience: boolean | null;
  language: FormLanguage;
  website: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
}

export type ValidationResult =
  | { ok: true; value: ApplicationInput }
  | { ok: false; errors: Record<string, string> };

const MIN_AGE_YEARS = 14;
const MAX_AGE_YEARS = 100;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9 ()\-.]{7,24}$/;
const DOCUMENT_PATTERN = /^[\p{L}\p{N} \-/]{3,40}$/u;

const text = (value: unknown, max: number): string | null => {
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

export const validateApplication = (
  body: unknown,
  today: Date = new Date(),
): ValidationResult => {
  const input = (body && typeof body === "object" ? body : {}) as Record<
    string,
    unknown
  >;
  const errors: Record<string, string> = {};

  const vacancyId = Number(input.vacancy_id);
  if (!Number.isInteger(vacancyId) || vacancyId <= 0) {
    errors.vacancy_id = "invalid";
  }

  const fullName = text(input.full_name, 200);
  if (!fullName || fullName.length < 2) errors.full_name = "required";
  // no control characters, and no spreadsheet formula as a name
  // eslint-disable-next-line no-control-regex
  else if (/^[=+\-@]|[\u0000-\u001f\u007f]/.test(fullName)) {
    errors.full_name = "invalid";
  }

  const dateOfBirth = text(input.date_of_birth, 10);
  if (!dateOfBirth || !isRealDate(dateOfBirth)) {
    errors.date_of_birth = "invalid";
  } else {
    const age = ageInYears(dateOfBirth, today);
    if (age < MIN_AGE_YEARS || age > MAX_AGE_YEARS) {
      errors.date_of_birth = "invalid";
    }
  }

  const phone = text(input.phone, 24);
  if (!phone || !PHONE_PATTERN.test(phone)) errors.phone = "invalid";

  const isUkrainian = input.citizenship === "UA";
  const country = text(input.country, 2)?.toUpperCase() ?? null;
  if (!isUkrainian && (!country || !/^[A-Z]{2}$/.test(country))) {
    errors.country = "required";
  }

  const documentNumber = text(input.document_number, 40);
  if (!documentNumber || !DOCUMENT_PATTERN.test(documentNumber)) {
    errors.document_number = "invalid";
  }

  const email = text(input.email, 254);
  if (email && !EMAIL_PATTERN.test(email)) errors.email = "invalid";

  if (input.consent !== true) errors.consent = "required";

  const language = FORM_LANGUAGES.find((code) => code === input.language);
  if (!language) errors.language = "invalid";

  // Hidden field a person never fills in: a filled one is a bot
  if (text(input.company_website, 200)) errors.spam = "rejected";

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    value: {
      vacancyId,
      fullName: fullName!,
      dateOfBirth: dateOfBirth!,
      phone: phone!,
      citizenship: isUkrainian ? "UA" : country!,
      documentNumber: documentNumber!,
      email,
      preferredRole: text(input.preferred_role, 120),
      hasRelevantExperience:
        typeof input.relevant_experience === "boolean"
          ? input.relevant_experience
          : null,
      language: language!,
      website: text(input.website, 200),
      utmSource: text(input.utm_source, 100),
      utmMedium: text(input.utm_medium, 100),
      utmCampaign: text(input.utm_campaign, 100),
    },
  };
};

/** Last word is the last name; everything before it is the first name */
export const splitFullName = (fullName: string) => {
  const parts = fullName.trim().split(/\s+/);
  const lastName = parts.length > 1 ? parts[parts.length - 1] : "";
  return {
    firstName: parts.slice(0, parts.length > 1 ? -1 : 1).join(" "),
    lastName,
  };
};
