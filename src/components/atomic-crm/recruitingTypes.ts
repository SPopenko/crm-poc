import type { Identifier, RaRecord } from "ra-core";

/**
 * Recruiting resources (docs/design/data-model.md). Re-exported from types.ts,
 * which stays the single import path; feature epics append to this file.
 */

export type StageKind =
  "in_progress" | "interview" | "recommended" | "declined";

export type VacancyStatus = "active" | "filled" | "cancelled";
export type Workplace = "on_site" | "hybrid" | "remote";
export type EmploymentType = "permanent" | "contract" | "temporary";
export type InterviewFormat = "phone" | "video" | "on_site";
export type InterviewStatus =
  "scheduled" | "completed" | "cancelled" | "no_show";
export type InterviewOutcome = "advance" | "hold" | "reject";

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

export type Vacancy = {
  title: string;
  unit_id: Identifier;
  pipeline_id: Identifier;
  status: VacancyStatus;
  location?: string | null;
  workplace: Workplace;
  employment_type: EmploymentType;
  salary_min?: number | null;
  salary_max?: number | null;
  openings: number;
  skills: string[];
  description?: string | null;
  /** The working recruiter; null until a recruiter takes the vacancy */
  staff_id?: Identifier | null;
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
  unit_id: Identifier;
  name: string;
  role?: string | null;
  phone?: string | null;
  email?: string | null;
  created_at?: string;
} & Pick<RaRecord, "id">;

export type AuditEntity = "candidate" | "vacancy" | "application";
export type AuditAction = "update" | "merge" | "assign";

/** Append-only change history of candidates and vacancies (audit_log) */
export type AuditLogEntry = {
  entity: AuditEntity;
  entity_id: Identifier;
  action: AuditAction;
  field?: string | null;
  old_value?: unknown;
  new_value?: unknown;
  staff_id?: Identifier | null;
  created_at: string;
} & Pick<RaRecord, "id">;

/** A merged-away candidate ID that still resolves to the kept record */
export type CandidateIdAlias = {
  alias_code: string;
  candidate_id: Identifier;
  created_at?: string;
} & Pick<RaRecord, "id">;

/** A row of the vacancies_summary view */
export type VacancySummary = Vacancy & {
  decision_maker_name?: string | null;
  unit_name?: string | null;
  recruiter_name?: string | null;
  /** { [stage_id]: count } for non-rejected stages */
  stage_counts: Record<string, number>;
  active_count: number;
  placed_count: number;
  days_open: number;
  /** Skills joined by a space, for the list search */
  skills_text?: string | null;
};

export type Application = {
  vacancy_id: Identifier;
  candidate_id: Identifier;
  stage_id: Identifier;
  stage_entered_at: string;
  index: number;
  submitted_at?: string | null;
  submitted_by?: Identifier | null;
  rejection_reason?: string | null;
  rejected_at?: string | null;
  source?: string | null;
  staff_id?: Identifier | null;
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
  vacancy_title: string;
  vacancy_status: VacancyStatus;
  unit_id: Identifier;
  vacancy_staff_id?: Identifier | null;
  unit_name?: string | null;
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
  staff_id?: Identifier | null;
  created_at?: string;
} & Pick<RaRecord, "id">;

/** `interviews_summary` view: an interview with its candidate and vacancy */
export type InterviewSummary = Interview & {
  vacancy_id: Identifier;
  candidate_id: Identifier;
  vacancy_staff_id?: Identifier | null;
  first_name: string;
  last_name: string;
  vacancy_title: string;
  unit_name?: string | null;
};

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
  staff_id?: Identifier | null;
  created_at?: string;
} & Pick<RaRecord, "id">;

/** A row of the submissions view (an application with submitted_at set) */
export type Submission = {
  vacancy_id: Identifier;
  candidate_id: Identifier;
  stage_id: Identifier;
  submitted_at: string;
  submitted_by?: Identifier | null;
  rejection_reason?: string | null;
  rejected_at?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  avatar?: { src?: string } | null;
  vacancy_title: string;
  unit_id: Identifier;
  unit_name?: string | null;
  submitted_by_name?: string | null;
  stage_name: string;
  stage_kind: StageKind;
} & Pick<RaRecord, "id">;

/** Parameters and results of the recruiting dataProvider methods (docs/v1/design/flows.md) */
export interface MoveApplicationParams {
  applicationId: Identifier;
  toStageId: Identifier;
  /** Position in the target column; defaults to 0 */
  index?: number;
  /** Required when the target stage kind is `rejected` */
  rejectionReason?: string;
  /** Optional activity note, saved as a candidate_notes row linked to the application */
  note?: { text: string; type?: string };
}

export interface AddCandidatesToVacancyParams {
  vacancyId: Identifier;
  candidateIds: Identifier[];
  source?: string;
}

export interface AddCandidatesToVacancyResult {
  added: Application[];
  /** Candidates already in the vacancy, skipped */
  skippedCandidateIds: Identifier[];
}

export interface CloseVacancyAsFilledParams {
  vacancyId: Identifier;
  /** Reject every non-placed, non-rejected application; default true */
  rejectOthers?: boolean;
  /** Defaults to "Position filled" */
  rejectionReason?: string;
  /** Defaults to "filled"; "cancelled" for a cancelled vacancy */
  status?: Extract<VacancyStatus, "filled" | "cancelled">;
  /** Why the vacancy was closed: a value of the closureReasons setting */
  closureReason?: string;
}

export interface CloseVacancyAsFilledResult {
  vacancy: Vacancy;
  rejectedCount: number;
}

export interface ReplacePipelineStageParams {
  /** The stage to delete */
  stageId: Identifier;
  /** The stage of the same pipeline its applications move to */
  targetStageId: Identifier;
}

export interface IssueRecommendationLetterParams {
  applicationId: Identifier;
  /** A stage of kind `recommended` */
  toStageId: Identifier;
  decisionDate: string;
  body: string;
  comment?: string | null;
  unitName?: string | null;
  signedBy?: string | null;
  /** A number typed by the recruiter; the next free one when absent */
  letterNumber?: string | null;
  numberFormat: string;
  /** Close the vacancy as Filled in the same step */
  closeVacancy?: {
    declineRest: boolean;
    closureReason: string;
    rejectionReason: string;
  };
}

export interface NextLetterNumberParams {
  numberFormat: string;
  year: number;
}

/** New position of a board card within its column */
export interface ApplicationPosition {
  id: Identifier;
  index: number;
}

/** The recommendation letter issued when a candidate is recommended (one per application) */
export type RecommendationLetter = {
  application_id: Identifier;
  candidate_id: Identifier;
  vacancy_id: Identifier;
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
