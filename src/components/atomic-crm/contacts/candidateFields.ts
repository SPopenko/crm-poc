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
