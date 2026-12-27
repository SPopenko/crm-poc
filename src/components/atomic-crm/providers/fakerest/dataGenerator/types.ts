import type {
  Application,
  AuditLogEntry,
  CandidateIdAlias,
  ApplicationStageChange,
  Unit,
  Candidate,
  CandidateNote,
  Interview,
  Vacancy,
  Pipeline,
  PipelineStage,
  RecommendationLetter,
  StaffMember,
  Tag,
  Task,
  UnitContactPoint,
} from "../../../types";
import type { ConfigurationContextValue } from "../../../root/ConfigurationContext";

export interface Db {
  units: Unit[];
  unit_contact_points: UnitContactPoint[];
  audit_log: AuditLogEntry[];
  candidate_id_aliases: CandidateIdAlias[];
  candidates: Candidate[];
  candidate_notes: CandidateNote[];
  staff: StaffMember[];
  tags: Tag[];
  tasks: Task[];
  pipelines: Pipeline[];
  pipeline_stages: PipelineStage[];
  vacancies: Vacancy[];
  applications: Application[];
  application_stage_changes: ApplicationStageChange[];
  interviews: Interview[];
  recommendation_letters: RecommendationLetter[];
  configuration: Array<{ id: number; config: ConfigurationContextValue }>;
}
