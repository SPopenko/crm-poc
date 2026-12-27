import type { PhoneNumberAndType } from "../types";

export type StaffMemberImport = {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
};

export const isStaffMember = (data: any): data is StaffMemberImport =>
  data != null &&
  typeof data === "object" &&
  !Array.isArray(data) &&
  data.id != null &&
  data.email != null &&
  data.first_name !== null &&
  data.last_name != null;

export type UnitImport = {
  id: number;
  name: string;
  staff_id?: number;
  description?: string;
  city?: string;
  country?: string;
  address?: string;
  website?: string;
  phone_number?: string;
  unit_type?: string;
  region?: string;
  notes?: string;
  contact_points?: Array<{
    name: string;
    role?: string;
    phone?: string;
    email?: string;
  }>;
  created_at?: string;
  updated_at?: string;
};

export const isUnit = (data: any): data is UnitImport =>
  data != null &&
  typeof data === "object" &&
  !Array.isArray(data) &&
  data.id != null &&
  data.name != null;

export type CandidateImport = {
  id: number;
  staff_id: number;
  /** Older files: a unit of the same file whose name is the employer */
  unit_id?: number;
  current_company?: string;
  first_name: string;
  last_name: string;
  title?: string;
  background?: string;
  linkedin_url?: string;
  avatar?: string;
  gender?: string;
  emails: Array<{ email: string; type: string }>;
  phones: PhoneNumberAndType[];
  tags: Array<string>;
  date_of_birth?: string;
  citizenship?: string;
  civilian_job?: string;
  city?: string;
  document_type?: string;
  document_number?: string;
  created_at?: string;
  updated_at?: string;
};

export const isCandidate = (data: any): data is CandidateImport =>
  data != null &&
  typeof data === "object" &&
  !Array.isArray(data) &&
  data.id != null &&
  typeof data.first_name === "string" &&
  typeof data.last_name === "string";

export type NoteImport = {
  candidate_id: number;
  staff_id: number;
  text: string;
  date: string;
  attachments: Array<{ url: string; name: string }>;
  created_at?: string;
  updated_at?: string;
};

export const isNote = (data: any): data is NoteImport =>
  data != null &&
  typeof data === "object" &&
  !Array.isArray(data) &&
  data.staff_id != null &&
  data.candidate_id != null &&
  data.text != null &&
  data.date != null;

export type TaskImport = {
  candidate_id: number;
  staff_id: number;
  text: string;
  due_date?: string;
  done_date?: string;
  created_at?: string;
  updated_at?: string;
};

export const isTask = (data: any): data is TaskImport =>
  data != null &&
  typeof data === "object" &&
  !Array.isArray(data) &&
  data.staff_id != null &&
  data.candidate_id != null &&
  data.text != null;
