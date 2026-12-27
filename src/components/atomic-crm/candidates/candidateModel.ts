import { Mars, NonBinary, Venus } from "lucide-react";

import type { Unit, Candidate, CandidateGender } from "../types";

export const defaultEmailJsonb = [{ email: null, type: null }];
export const defaultPhoneJsonb = [{ number: null, type: null }];

const cleanCandidateArrayFields = (data: Candidate) => {
  const cleanedEmailJsonb =
    data.email_jsonb?.filter((e) => e.email != null) || [];
  const cleanedPhoneJsonb =
    data.phone_jsonb?.filter((p) => p.number != null) || [];
  return {
    ...data,
    phone_jsonb: cleanedPhoneJsonb.length > 0 ? cleanedPhoneJsonb : null,
    email_jsonb: cleanedEmailJsonb.length > 0 ? cleanedEmailJsonb : null,
  };
};

export const cleanupCandidateForCreate = (data: Candidate) => {
  return cleanCandidateArrayFields({
    ...data,
    first_seen: new Date().toISOString(),
    last_seen: new Date().toISOString(),
    tags: [],
  });
};

export const cleanupCandidateForEdit = cleanCandidateArrayFields;

type TranslateFn = (key: string, options?: { [key: string]: any }) => string;

export const candidateGenderDefaultLabels: Record<string, string> = {
  male: "He/Him",
  female: "She/Her",
  nonbinary: "They/Them",
};

const personalInfoTypeMap: Record<string, string> = {
  Work: "work",
  Home: "home",
  Other: "other",
  Mobile: "mobile",
};

export const candidateGender: CandidateGender[] = [
  {
    value: "male",
    label: "resources.candidates.inputs.genders.male",
    icon: Mars,
  },
  {
    value: "female",
    label: "resources.candidates.inputs.genders.female",
    icon: Venus,
  },
  {
    value: "nonbinary",
    label: "resources.candidates.inputs.genders.nonbinary",
    icon: NonBinary,
  },
];

export const translateCandidateGenderLabel = (
  gender: { value: string; label: string },
  translate: TranslateFn,
) =>
  translate(gender.label, {
    _: candidateGenderDefaultLabels[gender.value] ?? gender.label,
  });

export const translatePersonalInfoTypeLabel = (
  type: string,
  translate: TranslateFn,
) =>
  translate(
    `resources.candidates.inputs.personal_info_types.${personalInfoTypeMap[type] ?? type.toLowerCase()}`,
    {
      _: type,
    },
  );

/**
 * Folds a long line according to vCard specification (max 75 chars per line)
 * Continuation lines start with a space
 */
function foldLine(line: string): string {
  const maxLength = 75;
  if (line.length <= maxLength) return line;

  const result: string[] = [];
  let currentLine = line.substring(0, maxLength);
  let remaining = line.substring(maxLength);

  result.push(currentLine);

  while (remaining.length > 0) {
    // Continuation lines start with a space and can have 74 more chars
    const chunkSize = maxLength - 1;
    currentLine = " " + remaining.substring(0, chunkSize);
    remaining = remaining.substring(chunkSize);
    result.push(currentLine);
  }

  return result.join("\r\n");
}

/**
 * Converts a candidate and their unit to vCard 3.0 format
 */
export function exportToVCard(
  candidate: Candidate,
  unit?: Unit,
  photoData?: { base64: string; mimeType: string },
): string {
  const lines: string[] = [];

  // vCard header
  lines.push("BEGIN:VCARD");
  lines.push("VERSION:3.0");

  // Name (N: Family Name;Given Name;Additional Names;Honorific Prefixes;Honorific Suffixes)
  lines.push(`N:${candidate.last_name};${candidate.first_name};;;`);

  // Formatted name
  lines.push(`FN:${candidate.first_name} ${candidate.last_name}`);

  // Title/Vacancy position
  if (candidate.title) {
    lines.push(`TITLE:${candidate.title}`);
  }

  // Organization
  if (unit?.name) {
    lines.push(`ORG:${unit.name}`);
  }

  // Emails
  if (candidate.email_jsonb && candidate.email_jsonb.length > 0) {
    candidate.email_jsonb.forEach((emailObj) => {
      const type = emailObj.type.toUpperCase();
      lines.push(`EMAIL;TYPE=${type}:${emailObj.email}`);
    });
  }

  // Phone numbers
  if (candidate.phone_jsonb && candidate.phone_jsonb.length > 0) {
    candidate.phone_jsonb.forEach((phoneObj) => {
      const type = phoneObj.type.toUpperCase();
      lines.push(`TEL;TYPE=${type}:${phoneObj.number}`);
    });
  }

  // LinkedIn URL
  if (candidate.linkedin_url) {
    lines.push(`URL:${candidate.linkedin_url}`);
  }

  // Background/Note
  if (candidate.background) {
    // Escape newlines and special characters in notes
    const escapedNote = candidate.background
      .replace(/\\/g, "\\\\")
      .replace(/\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");
    lines.push(`NOTE:${escapedNote}`);
  }

  // Photo/Avatar - vCard 3.0 format with base64 encoding
  if (photoData) {
    // Extract image type from MIME type (e.g., "image/png" -> "PNG")
    const imageType = photoData.mimeType.split("/")[1]?.toUpperCase() || "PNG";

    // vCard 3.0 format: PHOTO;ENCODING=b;TYPE=PNG:
    const photoLine = `PHOTO;ENCODING=b;TYPE=${imageType}:${photoData.base64}`;
    lines.push(foldLine(photoLine));
  }

  // vCard footer
  lines.push("END:VCARD");

  return lines.join("\r\n");
}
