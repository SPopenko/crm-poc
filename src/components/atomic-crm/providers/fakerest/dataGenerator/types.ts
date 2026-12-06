import type {
  Application,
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
  Sale,
  Tag,
  Task,
} from "../../../types";
import type { ConfigurationContextValue } from "../../../root/ConfigurationContext";

export interface Db {
  companies: Company[];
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
  configuration: Array<{ id: number; config: ConfigurationContextValue }>;
}
