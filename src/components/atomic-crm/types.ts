import type { Identifier, RaRecord } from "ra-core";
import type { ComponentType } from "react";

import type {
  COMPANY_CREATED,
  CONTACT_CREATED,
  CONTACT_NOTE_CREATED,
} from "./consts";

export type SignUpData = {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
};

export type SalesFormData = {
  avatar?: string;
  email: string;
  secondary_emails?: string[];
  password?: string;
  first_name: string;
  last_name: string;
  administrator: boolean;
  disabled: boolean;
};

export type Sale = {
  first_name: string;
  last_name: string;
  administrator: boolean;
  avatar?: RAFile;
  disabled?: boolean;
  user_id: string;

  /**
   * This is a copy of the user's email, to make it easier to handle by react admin
   * DO NOT UPDATE this field directly, it should be updated by the backend
   */
  email: string;

  secondary_emails?: string[];

  /**
   * This is used by the fake rest provider to store the password
   * DO NOT USE this field in your code besides the fake rest provider
   * @deprecated
   */
  password?: string;
} & Pick<RaRecord, "id">;

export type Company = {
  name: string;
  logo: RAFile;
  sector: string;
  size: 1 | 10 | 50 | 250 | 500;
  linkedin_url: string;
  website: string;
  phone_number: string;
  address: string;
  zipcode: string;
  city: string;
  state_abbr: string;
  sales_id?: Identifier;
  created_at: string;
  description: string;
  revenue: string;
  tax_identifier: string;
  country: string;
  context_links?: string[];
  fee_percent?: number | null;
  fee_type?: FeeType;
  retainer_amount?: number | null;
  exclusive?: boolean;
  guarantee_days?: number | null;
  nb_contacts?: number;
  nb_open_jobs?: number;
  /** v1.1: a company is a unit; the unit type comes from Settings */
  unit_type?: string | null;
  region?: string | null;
  notes?: string | null;
  /** From companies_summary */
  nb_contact_points?: number;
  open_recruiter_ids?: Identifier[];
  nb_unassigned_open_jobs?: number;
} & Pick<RaRecord, "id">;

export type FeeType = "contingency" | "retained";

export type EmailAndType = {
  email: string;
  type: "Work" | "Home" | "Other";
};

export type PhoneNumberAndType = {
  number: string;
  type: "Work" | "Home" | "Other";
};

export type Contact = {
  first_name: string;
  last_name: string;
  title: string;
  company_id?: Identifier | null;
  email_jsonb: EmailAndType[];
  avatar?: Partial<RAFile>;
  linkedin_url?: string | null;
  first_seen: string;
  last_seen: string;
  has_newsletter: boolean;
  tags: number[];
  gender: string;
  sales_id?: Identifier;
  status: string;
  background: string;
  phone_jsonb: PhoneNumberAndType[];
  nb_tasks?: number;
  company_name?: string;
  /** candidate (default) or client_contact (a hiring manager at a client) */
  contact_type?: ContactType;
  current_company?: string | null;
  location?: string | null;
  skills?: string[];
  expected_salary?: number | null;
  available_from?: string | null;
  source?: string | null;
  consent_legal_basis?: ConsentLegalBasis | null;
  consent_date?: string | null;
  resume?: Partial<RAFile> | null;
  resume_text?: string | null;
  pronouns?: string | null;
  date_of_birth?: string | null;
  /** ISO country code or name; anything but Ukraine gets an FN- ID */
  citizenship?: string | null;
  civilian_job?: string | null;
  city?: string | null;
  document_type?: string | null;
  document_number?: string | null;
  consent_source?: string | null;
  /** Permanent candidate ID (UA-######-c / FN-######-L), issued once on insert */
  candidate_code?: string | null;
  /** Stamps and answers of the public application form; read-only */
  intake?: ContactIntake | null;
  /** From contacts_summary: applications not in a placed or rejected stage */
  active_applications?: number;
} & Pick<RaRecord, "id">;

export type ContactType = "candidate" | "client_contact";

export type ConsentLegalBasis = "consent" | "legitimate_interest" | "contract";

export type ContactNote = {
  contact_id: Identifier;
  text: string;
  date: string;
  sales_id: Identifier;
  status: string;
  attachments?: AttachmentNote[];
  /** A noteTypes value: note, call, whatsapp, email, meeting, linkedin */
  type?: string;
  application_id?: Identifier | null;
} & Pick<RaRecord, "id">;

export type Tag = {
  id: number;
  name: string;
  color: string;
};

export type Task = {
  contact_id: Identifier;
  type: string;
  text: string;
  due_date: string;
  done_date?: string | null;
  sales_id?: Identifier;
  created_at?: string;
  application_id?: Identifier | null;
} & Pick<RaRecord, "id">;

export type ActivityCompanyCreated = {
  type: typeof COMPANY_CREATED;
  company_id: Identifier;
  company: Company;
  sales_id: Identifier;
  date: string;
} & Pick<RaRecord, "id">;

export type ActivityContactCreated = {
  type: typeof CONTACT_CREATED;
  company_id: Identifier;
  sales_id?: Identifier;
  contact: Contact;
  date: string;
} & Pick<RaRecord, "id">;

export type ActivityContactNoteCreated = {
  type: typeof CONTACT_NOTE_CREATED;
  sales_id?: Identifier;
  contactNote: ContactNote;
  date: string;
} & Pick<RaRecord, "id">;

export type Activity = RaRecord &
  (
    ActivityCompanyCreated | ActivityContactCreated | ActivityContactNoteCreated
  );

export interface RAFile {
  src: string;
  title: string;
  path?: string;
  rawFile: File;
  type?: string;
}

export type AttachmentNote = RAFile;

export interface LabeledValue {
  value: string;
  label: string;
}

export interface CandidateStatus extends LabeledValue {
  color: string;
}

export interface ContactGender {
  value: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

export type SearchResourceName =
  "companies" | "contacts" | "jobs" | "tasks" | "contact_notes";

export type SearchResult = {
  resource: SearchResourceName;
  record_id: Identifier;
  title: string | null;
  subtitle: string | null;
  contact_id: Identifier | null;
  job_id: Identifier | null;
  date: string | null;
  /** The searched fields, to show and highlight where the query matched. */
  content: string | null;
};

export * from "./recruitingTypes";

export type ContactIntake = {
  source?: string;
  website?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  form_language?: string;
  received_at?: string;
  answers?: Record<string, unknown>;
};
