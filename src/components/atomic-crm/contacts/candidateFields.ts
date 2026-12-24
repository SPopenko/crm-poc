import type { ConsentLegalBasis } from "../types";

/** Choices of contacts.consent_legal_basis; name is an i18n key, defaultLabel its fallback */
export const consentLegalBases: {
  id: ConsentLegalBasis;
  name: string;
  defaultLabel: string;
}[] = [
  {
    id: "consent",
    name: "resources.contacts.consent.consent",
    defaultLabel: "Consent",
  },
  {
    id: "legitimate_interest",
    name: "resources.contacts.consent.legitimate_interest",
    defaultLabel: "Legitimate interest",
  },
  {
    id: "contract",
    name: "resources.contacts.consent.contract",
    defaultLabel: "Contract",
  },
];

/** Choices of contacts.document_type; name is an i18n key, defaultLabel its fallback */
export const documentTypes = [
  {
    id: "Passport",
    name: "resources.contacts.document_types.passport",
    defaultLabel: "Passport",
  },
  {
    id: "National ID",
    name: "resources.contacts.document_types.national_id",
    defaultLabel: "National ID",
  },
  {
    // the public form asks Ukrainians for "passport or ID card"
    id: "ua_id",
    name: "resources.contacts.document_types.ua_id",
    defaultLabel: "Passport or ID card",
  },
  {
    id: "Residence permit",
    name: "resources.contacts.document_types.residence_permit",
    defaultLabel: "Residence permit",
  },
];

/** The translated label of a stored document type; free text is kept as typed */
export const getDocumentTypeLabel = (
  value: string | null | undefined,
  translate: (key: string, options: { _: string }) => string,
): string | undefined => {
  const type = documentTypes.find((item) => item.id === value);
  return type
    ? translate(type.name, { _: type.defaultLabel })
    : (value ?? undefined);
};
