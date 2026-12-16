import type { Identifier, RaRecord } from "ra-core";

/**
 * Recruiting resources (docs/design/data-model.md). Re-exported from types.ts,
 * which stays the single import path; feature epics append to this file.
 */

/**
 * v1.1 kinds are in_progress, interview, recommended and declined. The v1 kinds
 * (active, submitted, offer, placed, rejected) stay valid until story #86 removes
 * the v1 leftovers; use the helpers of pipelines/stageKinds.ts instead of
 * comparing kinds directly.
 */
export type StageKind =
  | "in_progress"
  | "interview"
  | "recommended"
  | "declined"
  | "active"
  | "submitted"
  | "offer"
  | "placed"
  | "rejected";

export type JobStatus = "active" | "filled" | "cancelled";
export type Workplace = "on_site" | "hybrid" | "remote";
export type EmploymentType = "permanent" | "contract" | "temporary";
export type InterviewFormat = "phone" | "video" | "on_site";
export type InterviewStatus =
  "scheduled" | "completed" | "cancelled" | "no_show";
export type InterviewOutcome = "advance" | "hold" | "reject";
export type OfferStatus =
  "draft" | "extended" | "accepted" | "declined" | "withdrawn";
export type InvoiceStatus = "not_invoiced" | "invoiced" | "paid";

export type Pipeline = {
  name: string;
  description?: string | null;
  is_default: boolean;
  archived_at?: string | null;
  created_at?: string;
} & Pick<RaRecord, "id">;

export type PipelineStage = {
  pipeline_id: Identifier;
  name: string;
  kind: StageKind;
  position: number;
  color?: string | null;
  sla_days?: number | null;
  created_at?: string;
} & Pick<RaRecord, "id">;

export type JobType = {
  name: string;
  pipeline_id: Identifier;
  default_employment_type?: EmploymentType | null;
  archived_at?: string | null;
  created_at?: string;
} & Pick<RaRecord, "id">;

export type Job = {
  title: string;
  company_id: Identifier;
  hiring_manager_id?: Identifier | null;
  job_type_id: Identifier;
  pipeline_id: Identifier;
  status: JobStatus;
  location?: string | null;
  workplace: Workplace;
  employment_type: EmploymentType;
  salary_min?: number | null;
  salary_max?: number | null;
  /** null = the client's fee */
  fee_percent?: number | null;
  openings: number;
  skills: string[];
  description?: string | null;
  /** The working recruiter; null until a recruiter takes the vacancy */
  sales_id?: Identifier | null;
  position_code?: string | null;
  who_can_apply?: string | null;
  /** A unit contact point who interviews and decides */
  decision_maker_id?: Identifier | null;
  closure_reason?: string | null;
  is_public?: boolean;
  opened_at: string;
  closed_at?: string | null;
  created_at?: string;
} & Pick<RaRecord, "id">;

/** A person at a unit: unit_contact_points */
export type UnitContactPoint = {
  company_id: Identifier;
  name: string;
  role?: string | null;
  phone?: string | null;
  email?: string | null;
  created_at?: string;
} & Pick<RaRecord, "id">;

export type AuditEntity = "contact" | "job" | "application";
export type AuditAction = "update" | "merge" | "assign";

/** Append-only change history of candidates and vacancies (audit_log) */
export type AuditLogEntry = {
  entity: AuditEntity;
  entity_id: Identifier;
  action: AuditAction;
  field?: string | null;
  old_value?: unknown;
  new_value?: unknown;
  sales_id?: Identifier | null;
  created_at: string;
} & Pick<RaRecord, "id">;

/** A merged-away candidate ID that still resolves to the kept record */
export type CandidateIdAlias = {
  alias_code: string;
  contact_id: Identifier;
  created_at?: string;
} & Pick<RaRecord, "id">;

/** A row of the jobs_summary view */
export type JobSummary = Job & {
  decision_maker_name?: string | null;
  company_name?: string | null;
  job_type_name?: string | null;
  recruiter_name?: string | null;
  hiring_manager_name?: string | null;
  /** { [stage_id]: count } for non-rejected stages */
  stage_counts: Record<string, number>;
  active_count: number;
  placed_count: number;
  days_open: number;
  effective_fee_percent?: number | null;
  /** Skills joined by a space, for the list search */
  skills_text?: string | null;
};

export type Application = {
  job_id: Identifier;
  contact_id: Identifier;
  stage_id: Identifier;
  stage_entered_at: string;
  index: number;
  submitted_at?: string | null;
  submitted_by?: Identifier | null;
  rejection_reason?: string | null;
  rejected_at?: string | null;
  source?: string | null;
  sales_id?: Identifier | null;
  created_at?: string;
} & Pick<RaRecord, "id">;

/** A row of the applications_summary view */
export type ApplicationSummary = Application & {
  first_name?: string | null;
  last_name?: string | null;
  avatar?: { src?: string } | null;
  title?: string | null;
  location?: string | null;
  civilian_job?: string | null;
  city?: string | null;
  job_title: string;
  job_status: JobStatus;
  company_id: Identifier;
  job_sales_id?: Identifier | null;
  company_name?: string | null;
  stage_name: string;
  stage_kind: StageKind;
  stage_position: number;
  days_in_stage: number;
  next_interview_at?: string | null;
};

export type ApplicationStageChange = {
  application_id: Identifier;
  from_stage_id?: Identifier | null;
  to_stage_id?: Identifier | null;
  to_stage_name: string;
  changed_at: string;
  sales_id?: Identifier | null;
  created_at?: string;
} & Pick<RaRecord, "id">;

export type Interview = {
  application_id: Identifier;
  stage_id?: Identifier | null;
  scheduled_at: string;
  duration_minutes: number;
  format: InterviewFormat;
  location?: string | null;
  interviewers?: string | null;
  status: InterviewStatus;
  outcome?: InterviewOutcome | null;
  rating?: number | null;
  feedback?: string | null;
  sales_id?: Identifier | null;
  created_at?: string;
} & Pick<RaRecord, "id">;

export type Offer = {
  application_id: Identifier;
  salary: number;
  start_date?: string | null;
  status: OfferStatus;
  extended_at?: string | null;
  responded_at?: string | null;
  notes?: string | null;
  sales_id?: Identifier | null;
  created_at?: string;
} & Pick<RaRecord, "id">;

export type Placement = {
  application_id: Identifier;
  job_id: Identifier;
  contact_id: Identifier;
  company_id: Identifier;
  offer_id?: Identifier | null;
  salary: number;
  start_date: string;
  fee_percent: number;
  fee_amount: number;
  guarantee_end_date?: string | null;
  placed_at: string;
  invoice_status: InvoiceStatus;
  sales_id?: Identifier | null;
  created_at?: string;
} & Pick<RaRecord, "id">;

/** A row of the placements_summary view */
export type PlacementSummary = Placement & {
  first_name?: string | null;
  last_name?: string | null;
  job_title?: string | null;
  company_name?: string | null;
  recruiter_name?: string | null;
};

/** A row of the submissions view (an application with submitted_at set) */
export type Submission = {
  job_id: Identifier;
  contact_id: Identifier;
  stage_id: Identifier;
  submitted_at: string;
  submitted_by?: Identifier | null;
  rejection_reason?: string | null;
  rejected_at?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  avatar?: { src?: string } | null;
  job_title: string;
  company_id: Identifier;
  company_name?: string | null;
  submitted_by_name?: string | null;
  stage_name: string;
  stage_kind: StageKind;
} & Pick<RaRecord, "id">;

/** Parameters and results of the recruiting dataProvider methods (docs/design/flows.md) */
export interface MoveApplicationParams {
  applicationId: Identifier;
  toStageId: Identifier;
  /** Position in the target column; defaults to 0 */
  index?: number;
  /** Required when the target stage kind is `rejected` */
  rejectionReason?: string;
  /** Optional activity note, saved as a contact_notes row linked to the application */
  note?: { text: string; type?: string };
}

export interface AddCandidatesToJobParams {
  jobId: Identifier;
  contactIds: Identifier[];
  source?: string;
}

export interface AddCandidatesToJobResult {
  added: Application[];
  /** Candidates already in the job, skipped */
  skippedContactIds: Identifier[];
}

export interface PlaceApplicationParams {
  applicationId: Identifier;
  salary: number;
  startDate: string;
  /** Defaults to job.fee_percent ?? client.fee_percent ?? settings.defaultFeePercent */
  feePercent?: number;
  /** Defaults to round(salary * feePercent / 100) */
  feeAmount?: number;
  /** Defaults to start_date + (client.guarantee_days ?? settings.guaranteeDays) */
  guaranteeEndDate?: string | null;
  offerId?: Identifier | null;
  /** Credited recruiter; defaults to the job's recruiter */
  salesId?: Identifier | null;
}

export interface PlaceApplicationResult {
  placement: Placement;
  application: Application;
  /** True when placed applications now cover every opening of the job */
  jobFilled: boolean;
}

export interface CloseJobAsFilledParams {
  jobId: Identifier;
  /** Reject every non-placed, non-rejected application; default true */
  rejectOthers?: boolean;
  /** Defaults to "Position filled" */
  rejectionReason?: string;
  /** Defaults to "filled"; "cancelled" for a cancelled job */
  status?: Extract<JobStatus, "filled" | "cancelled">;
  /** Why the vacancy was closed: a value of the closureReasons setting */
  closureReason?: string;
}

export interface CloseJobAsFilledResult {
  job: Job;
  rejectedCount: number;
}

export interface ReplacePipelineStageParams {
  /** The stage to delete */
  stageId: Identifier;
  /** The stage of the same pipeline its applications move to */
  targetStageId: Identifier;
}

export interface SwitchJobPipelineParams {
  jobId: Identifier;
  pipelineId: Identifier;
  /** { [current stage id]: stage id of the new pipeline } for every stage holding applications */
  stageMapping: Record<string, Identifier>;
}

/** The recommendation letter issued when a candidate is recommended (one per application) */
export type RecommendationLetter = {
  application_id: Identifier;
  contact_id: Identifier;
  job_id: Identifier;
  letter_number: string;
  issued_at: string;
  decision_date: string;
  comment?: string | null;
  /** The template filled with the record data, as issued */
  body: string;
  unit_name?: string | null;
  signed_by?: string | null;
  prepared_by?: string | null;
  issued_by?: Identifier | null;
  created_at?: string;
} & Pick<RaRecord, "id">;
