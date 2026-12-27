import { required, useLocaleState, useTranslate } from "ra-core";
import { DateInput } from "@/components/admin/date-input";
import { FileInput } from "@/components/admin/file-input";
import { RadioButtonGroupInput } from "@/components/admin/radio-button-group-input";
import { SelectInput } from "@/components/admin/select-input";
import { TextArrayInput } from "@/components/admin/text-array-input";
import { TextInput } from "@/components/admin/text-input";

import { AttachmentField } from "../notes/AttachmentField";
import { useConfigurationContext } from "../root/ConfigurationContext";
import { consentLegalBases, documentTypes } from "./candidateFields";
import { getCountryChoices } from "./countries";
import {
  candidateGender,
  translateCandidateGenderLabel,
} from "./candidateModel";

/**
 * Candidate-specific sections of the candidate form (E08): profile, resume and
 * consent. Labels default to resources.candidates.fields.<source>, humanized.
 */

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

/** Identity: pronouns, names, date of birth and citizenship (the ID format follows it) */
export const CandidateIdentityInputs = () => {
  const translate = useTranslate();
  const [locale = "en"] = useLocaleState();
  return (
    <div className="flex flex-col gap-4">
      <SectionTitle
        i18nKey="resources.candidates.field_categories.identity"
        label="Identity"
      />
      <RadioButtonGroupInput
        label={false}
        row
        source="gender"
        choices={candidateGender}
        helperText={false}
        optionText={(choice) =>
          translateCandidateGenderLabel(choice, translate)
        }
        translateChoice={false}
        optionValue="value"
        defaultValue={candidateGender[0].value}
      />
      <TextInput source="first_name" validate={required()} helperText={false} />
      <TextInput source="last_name" validate={required()} helperText={false} />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <DateInput
          source="date_of_birth"
          validate={required()}
          helperText={false}
        />
        <SelectInput
          source="citizenship"
          choices={getCountryChoices(locale)}
          translateChoice={false}
          validate={required()}
          parse={emptyToNull}
          helperText={false}
        />
      </div>
    </div>
  );
};

export const CandidateProfileInputs = () => {
  const translate = useTranslate();
  return (
    <div className="flex flex-col gap-4">
      <SectionTitle
        i18nKey="resources.candidates.field_categories.profile"
        label="Profile"
      />
      <TextInput source="civilian_job" helperText={false} />
      <TextInput source="current_company" helperText={false} />
      <TextInput source="city" helperText={false} />
      <TextArrayInput
        source="skills"
        helperText={false}
        placeholder={translate("resources.candidates.placeholders.skills", {
          _: "Electronics, First aid...",
        })}
      />
      <DateInput source="available_from" helperText={false} />
    </div>
  );
};

export const CandidateDocumentInputs = () => {
  const translate = useTranslate();
  return (
    <div className="flex flex-col gap-4">
      <SectionTitle
        i18nKey="resources.candidates.field_categories.documents"
        label="Documents"
      />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <SelectInput
          source="document_type"
          // lets the column shrink to its half of the grid
          className="min-w-0 grid-cols-1"
          choices={documentTypes.map((type) => ({
            id: type.id,
            name: translate(type.name, { _: type.defaultLabel }),
          }))}
          translateChoice={false}
          parse={emptyToNull}
          helperText={false}
        />
        <TextInput source="document_number" helperText={false} />
      </div>
    </div>
  );
};

export const CandidateResumeInputs = () => (
  <div className="flex flex-col gap-4">
    <SectionTitle
      i18nKey="resources.candidates.field_categories.resume"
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
  const { candidateSources } = useConfigurationContext();
  return (
    <div className="flex flex-col gap-4">
      <SectionTitle
        i18nKey="resources.candidates.field_categories.consent"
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
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
        <DateInput source="consent_date" helperText={false} />
      </div>
    </div>
  );
};

const emptyToNull = (value: unknown) => (value === "" ? null : value);
