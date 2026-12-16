import type {
  Application,
  AuditLogEntry,
  CandidateIdAlias,
  ApplicationStageChange,
  Company,
  Contact,
  ContactNote,
  Interview,
  Job,
  JobType,
  Offer,
  Pipeline,
  PipelineStage,
  Placement,
  RecommendationLetter,
  Sale,
  Tag,
  Task,
  UnitContactPoint,
} from "../../../types";
import type { ConfigurationContextValue } from "../../../root/ConfigurationContext";

export interface Db {
  companies: Company[];
  unit_contact_points: UnitContactPoint[];
  audit_log: AuditLogEntry[];
  candidate_id_aliases: CandidateIdAlias[];
  contacts: Contact[];
  contact_notes: ContactNote[];
  sales: Sale[];
  tags: Tag[];
  tasks: Task[];
  pipelines: Pipeline[];
  pipeline_stages: PipelineStage[];
  job_types: JobType[];
  jobs: Job[];
  applications: Application[];
  application_stage_changes: ApplicationStageChange[];
  interviews: Interview[];
  offers: Offer[];
  placements: Placement[];
  recommendation_letters: RecommendationLetter[];
  configuration: Array<{ id: number; config: ConfigurationContextValue }>;
}
