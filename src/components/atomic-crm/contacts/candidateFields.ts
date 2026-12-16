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
    id: "Residence permit",
    name: "resources.contacts.document_types.residence_permit",
    defaultLabel: "Residence permit",
  },
];
