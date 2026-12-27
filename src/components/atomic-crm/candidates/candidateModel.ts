import { Mars, NonBinary, Venus } from "lucide-react";

import type { Candidate, CandidateGender } from "../types";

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
