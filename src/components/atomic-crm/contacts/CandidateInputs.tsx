import { useTranslate } from "ra-core";
import { DateInput } from "@/components/admin/date-input";
import { FileInput } from "@/components/admin/file-input";
import { NumberInput } from "@/components/admin/number-input";
import { RadioButtonGroupInput } from "@/components/admin/radio-button-group-input";
import { SelectInput } from "@/components/admin/select-input";
import { TextArrayInput } from "@/components/admin/text-array-input";
import { TextInput } from "@/components/admin/text-input";

import { AttachmentField } from "../notes/AttachmentField";
import { useConfigurationContext } from "../root/ConfigurationContext";
import { consentLegalBases } from "./candidateFields";

/**
 * Candidate-specific sections of the contact form (E08): profile, resume and
 * consent. Labels default to resources.contacts.fields.<source>, humanized.
 */

const contactTypes = [
  {
    id: "candidate",
    name: "resources.contacts.contact_types.candidate",
    defaultLabel: "Candidate",
  },
  {
    id: "client_contact",
    name: "resources.contacts.contact_types.client_contact",
    defaultLabel: "Hiring manager",
  },
];

export const ContactTypeInput = () => {
  const translate = useTranslate();
  return (
    <RadioButtonGroupInput
      source="contact_type"
      label={false}
      row
      choices={contactTypes}
      optionText={(choice) =>
        translate(choice.name, { _: choice.defaultLabel })
      }
      translateChoice={false}
      defaultValue="candidate"
      helperText={false}
    />
  );
};

const SectionTitle = ({
  i18nKey,
  label,
}: {
  i18nKey: string;
  label: string;
}) => {
  const translate = useTranslate();
  return (
    <h6 className="text-lg font-semibold">
      {translate(i18nKey, { _: label })}
    </h6>
  );
};

export const CandidateProfileInputs = () => {
  const { candidateSources } = useConfigurationContext();
  return (
    <div className="flex flex-col gap-4">
      <SectionTitle
        i18nKey="resources.contacts.field_categories.profile"
        label="Profile"
      />
      <TextInput source="title" helperText={false} />
      <TextInput source="current_company" helperText={false} />
      <TextInput source="location" helperText={false} />
      <TextArrayInput
        source="skills"
        helperText={false}
        placeholder="React, Python, Sales..."
      />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <DateInput source="available_from" helperText={false} />
        <NumberInput source="expected_salary" min={0} helperText={false} />
      </div>
      <SelectInput
        source="source"
        choices={candidateSources.map((source) => ({
          id: source.value,
          name: source.label,
        }))}
        translateChoice={false}
        parse={emptyToNull}
        helperText={false}
      />
    </div>
  );
};

export const CandidateResumeInputs = () => (
  <div className="flex flex-col gap-4">
    <SectionTitle
      i18nKey="resources.contacts.field_categories.resume"
      label="Resume"
    />
    <FileInput source="resume" helperText={false}>
      <AttachmentField source="src" title="title" target="_blank" />
    </FileInput>
    <TextInput source="resume_text" multiline rows={4} helperText={false} />
  </div>
);

export const CandidateConsentInputs = () => {
  const translate = useTranslate();
  return (
    <div className="flex flex-col gap-4">
      <SectionTitle
        i18nKey="resources.contacts.field_categories.consent"
        label="Consent"
      />
      <SelectInput
        source="consent_legal_basis"
        choices={consentLegalBases.map((basis) => ({
          id: basis.id,
          name: translate(basis.name, { _: basis.defaultLabel }),
        }))}
        translateChoice={false}
        parse={emptyToNull}
        helperText={false}
      />
      <DateInput source="consent_date" helperText={false} />
    </div>
  );
};

const emptyToNull = (value: unknown) => (value === "" ? null : value);
