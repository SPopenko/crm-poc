import type { ConfigurationContextValue } from "./ConfigurationContext";
import { DEFAULT_LETTER_TEMPLATE } from "../letters/letterTemplate";
// Import the logos as module assets so Vite resolves their URL relative to the
// JS chunk (import.meta.url), not the current route. A plain "./logos/..." path
// breaks on nested routes like /oauth/consent and under a deployment sub-path.
import darkModeLogo from "./logos/logo_atomic_crm_dark.svg";
import lightModeLogo from "./logos/logo_atomic_crm_light.svg";

export const defaultDarkModeLogo = darkModeLogo;
export const defaultLightModeLogo = lightModeLogo;

export const defaultCurrency = "USD";

export const defaultTitle = "Recruiting CRM";

export const defaultCompanySectors = [
  { value: "communication-services", label: "Communication Services" },
  { value: "consumer-discretionary", label: "Consumer Discretionary" },
  { value: "consumer-staples", label: "Consumer Staples" },
  { value: "energy", label: "Energy" },
  { value: "financials", label: "Financials" },
  { value: "health-care", label: "Health Care" },
  { value: "industrials", label: "Industrials" },
  { value: "information-technology", label: "Information Technology" },
  { value: "materials", label: "Materials" },
  { value: "real-estate", label: "Real Estate" },
  { value: "utilities", label: "Utilities" },
];

export const defaultCandidateStatuses = [
  { value: "new", label: "New", color: "#7dbde8" },
  { value: "actively-looking", label: "Actively looking", color: "#a4e87d" },
  { value: "open-to-offers", label: "Open to offers", color: "#e8cb7d" },
  { value: "not-looking", label: "Not looking", color: "#c4c4c4" },
  { value: "placed", label: "Placed", color: "#e88b7d" },
];

/** Candidate status set when a candidate is placed (placeApplication) */
export const PLACED_CANDIDATE_STATUS = "placed";

export const defaultCandidateSources = [
  { value: "public-form", label: "Public form" },
  { value: "unit-website", label: "Unit website" },
  { value: "referral", label: "Referral" },
  { value: "phone-call", label: "Phone call" },
  { value: "recruitment-event", label: "Recruitment event" },
  { value: "csv-import", label: "CSV import" },
  { value: "other", label: "Other" },
];

/** Required rejection reason, used by the job-filled flow (closeJobAsFilled) */
export const POSITION_FILLED_REASON = "position-filled";

export const defaultRejectionReasons = [
  { value: "failed-tests", label: "Did not pass the tests" },
  { value: "not-qualified", label: "Requirements not met" },
  { value: "documents-invalid", label: "Documents missing or invalid" },
  { value: "not-recommended", label: "Not recommended after interview" },
  { value: "withdrew", label: "Candidate withdrew" },
  { value: "no-response", label: "No answer after 3 attempts" },
  { value: POSITION_FILLED_REASON, label: "Vacancy filled" },
  { value: "other", label: "Other" },
];

/** Closure reasons of a vacancy; "filled" is the one used when it is Filled */
export const VACANCY_FILLED_CLOSURE_REASON = "filled";

export const defaultClosureReasons = [
  { value: VACANCY_FILLED_CLOSURE_REASON, label: "Filled" },
  { value: "cancelled-by-unit", label: "Cancelled by unit" },
  { value: "requirements-changed", label: "Requirements changed" },
  { value: "created-by-mistake", label: "Created by mistake" },
];

export const defaultNoteTypes = [
  { value: "note", label: "Note" },
  { value: "call", label: "Call" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "email", label: "Email" },
  { value: "meeting", label: "Meeting" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "test", label: "Test result" },
];

export const defaultTaskTypes = [
  { value: "none", label: "None" },
  { value: "call", label: "Call" },
  { value: "email", label: "Email" },
  { value: "interview", label: "Interview" },
  { value: "follow-up", label: "Follow-up" },
  { value: "check-documents", label: "Check documents" },
  { value: "send-letter", label: "Send letter" },
];

export const defaultWorkplaces = [
  { value: "on_site", label: "On-site" },
  { value: "hybrid", label: "Hybrid" },
  { value: "remote", label: "Remote" },
];

export const defaultEmploymentTypes = [
  { value: "permanent", label: "Permanent" },
  { value: "contract", label: "Contract" },
  { value: "temporary", label: "Temporary" },
];

export const defaultFeePercent = 20;

export const defaultGuaranteeDays = 90;

export const defaultUnitTypes = [
  { value: "regional-office", label: "Regional office" },
  { value: "field-unit", label: "Field unit" },
  { value: "training-center", label: "Training center" },
  { value: "support-unit", label: "Support unit" },
];

export const defaultConfiguration: ConfigurationContextValue = {
  companySectors: defaultCompanySectors,
  unitTypes: defaultUnitTypes,
  currency: defaultCurrency,
  candidateStatuses: defaultCandidateStatuses,
  candidateSources: defaultCandidateSources,
  rejectionReasons: defaultRejectionReasons,
  closureReasons: defaultClosureReasons,
  noteTypes: defaultNoteTypes,
  taskTypes: defaultTaskTypes,
  letterTemplate: DEFAULT_LETTER_TEMPLATE,
  workplaces: defaultWorkplaces,
  employmentTypes: defaultEmploymentTypes,
  defaultFeePercent,
  guaranteeDays: defaultGuaranteeDays,
  title: defaultTitle,
  darkModeLogo: defaultDarkModeLogo,
  lightModeLogo: defaultLightModeLogo,
};
