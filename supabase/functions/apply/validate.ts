/**
 * Validation of a public application (story #78). Pure, so it is unit tested.
 * Answers use language-neutral keys; the form language is only a stamp.
 */

import { readApplicant, readText } from "../_shared/applicationRules.ts";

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

export const validateApplication = (
  body: unknown,
  today: Date = new Date(),
): ValidationResult => {
  const input = (body && typeof body === "object" ? body : {}) as Record<
    string,
    unknown
  >;
  const applicant = readApplicant(input, today);
  const errors: Record<string, string> = { ...applicant.errors };

  const vacancyId = Number(input.vacancy_id);
  if (!Number.isSafeInteger(vacancyId) || vacancyId <= 0) {
    errors.vacancy_id = "invalid";
  }

  const language = FORM_LANGUAGES.find((code) => code === input.language);
  if (!language) errors.language = "invalid";

  // Hidden field a person never fills in: a filled one is a bot
  if (readText(input.unit_website, 200)) errors.spam = "rejected";

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const {
    fullName,
    dateOfBirth,
    phone,
    isUkrainian,
    country,
    documentNumber,
    email,
  } = applicant.values;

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
      preferredRole: readText(input.preferred_role, 120),
      hasRelevantExperience:
        typeof input.relevant_experience === "boolean"
          ? input.relevant_experience
          : null,
      language: language!,
      website: readText(input.website, 200),
      utmSource: readText(input.utm_source, 100),
      utmMedium: readText(input.utm_medium, 100),
      utmCampaign: readText(input.utm_campaign, 100),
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
