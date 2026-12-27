import type { Identifier, RaRecord } from "ra-core";
import type { ComponentType } from "react";

import type {
  UNIT_CREATED,
  CANDIDATE_CREATED,
  CANDIDATE_NOTE_CREATED,
} from "./consts";

export type SignUpData = {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
};

export type StaffFormData = {
  /** null removes the picture, undefined leaves it as it is */
  avatar?: RAFile | null;
  email: string;
  secondary_emails?: string[];
  password?: string;
  first_name: string;
  last_name: string;
  administrator: boolean;
  disabled: boolean;
};

export type StaffMember = {
  first_name: string;
  last_name: string;
  administrator: boolean;
  avatar?: RAFile | null;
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

export type Unit = {
  name: string;
  logo: RAFile;
  website: string;
  phone_number: string;
  address: string;
  city: string;
  staff_id?: Identifier;
  created_at: string;
  description: string;
  country: string;
  nb_candidates?: number;
  nb_open_vacancies?: number;
  /** v1.1: a unit is a unit; the unit type comes from Settings */
  unit_type?: string | null;
  region?: string | null;
  notes?: string | null;
  /** From units_summary */
  nb_contact_points?: number;
  open_recruiter_ids?: Identifier[];
  nb_unassigned_open_vacancies?: number;
} & Pick<RaRecord, "id">;

export type EmailAndType = {
  email: string;
  type: "Work" | "Home" | "Other" | "Mobile";
};

export type PhoneNumberAndType = {
  number: string;
  type: "Work" | "Home" | "Other" | "Mobile";
};

export type Candidate = {
  first_name: string;
  last_name: string;
  title: string;
  unit_id?: Identifier | null;
  email_jsonb: EmailAndType[];
  avatar?: Partial<RAFile>;
  linkedin_url?: string | null;
  first_seen: string;
  last_seen: string;
  tags: number[];
  gender: string;
  staff_id?: Identifier;
  status: string;
  background: string;
  phone_jsonb: PhoneNumberAndType[];
  nb_tasks?: number;
  unit_name?: string;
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
  intake?: CandidateIntake | null;
  /** From candidates_summary: applications not in a recommended or declined stage */
  active_applications?: number;
} & Pick<RaRecord, "id">;

export type ConsentLegalBasis = "consent" | "legitimate_interest" | "contract";

export type CandidateNote = {
  candidate_id: Identifier;
  text: string;
  date: string;
  staff_id: Identifier;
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
  candidate_id: Identifier;
  type: string;
  text: string;
  due_date: string;
  done_date?: string | null;
  staff_id?: Identifier;
  created_at?: string;
  application_id?: Identifier | null;
  /** The interview this task stands for: the task follows it */
  interview_id?: Identifier | null;
} & Pick<RaRecord, "id">;

export type ActivityUnitCreated = {
  type: typeof UNIT_CREATED;
  unit_id: Identifier;
  unit: Unit;
  staff_id: Identifier;
  date: string;
} & Pick<RaRecord, "id">;

export type ActivityCandidateCreated = {
  type: typeof CANDIDATE_CREATED;
  unit_id: Identifier;
  staff_id?: Identifier;
  candidate: Candidate;
  date: string;
} & Pick<RaRecord, "id">;

export type ActivityCandidateNoteCreated = {
  type: typeof CANDIDATE_NOTE_CREATED;
  staff_id?: Identifier;
  candidateNote: CandidateNote;
  date: string;
} & Pick<RaRecord, "id">;

export type Activity = RaRecord &
  (
    | ActivityUnitCreated
    | ActivityCandidateCreated
    | ActivityCandidateNoteCreated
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

export interface CandidateGender {
  value: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

export type SearchResourceName =
  "units" | "candidates" | "vacancies" | "tasks" | "candidate_notes";

export type SearchResult = {
  resource: SearchResourceName;
  record_id: Identifier;
  title: string | null;
  subtitle: string | null;
  candidate_id: Identifier | null;
  vacancy_id: Identifier | null;
  date: string | null;
  /** The searched fields, to show and highlight where the query matched. */
  content: string | null;
};

export * from "./recruitingTypes";

export type CandidateIntake = {
  source?: string;
  website?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  form_language?: string;
  received_at?: string;
  /** The random number the applicant was given */
  reference?: string;
  answers?: Record<string, unknown>;
};
