import type {
  JobType,
  Pipeline,
  PipelineStage,
  StageKind,
} from "../../../types";
import type { Db } from "./types";

type StageSeed = [name: string, kind: StageKind, slaDays?: number];

/**
 * The single v1.1 pipeline, identical to the one the v11_foundation migration
 * inserts in Supabase. Job types stay until story #86 and all use it.
 */
export const PIPELINE_SEEDS: Array<{
  name: string;
  description: string;
  is_default: boolean;
  stages: StageSeed[];
}> = [
  {
    name: "Recruitment pipeline",
    description: "The single pipeline of every vacancy",
    is_default: true,
    stages: [
      ["Applied", "in_progress"],
      ["Screening call", "in_progress"],
      ["Documents check", "in_progress"],
      ["Tests", "in_progress"],
      ["Interview", "interview"],
      ["Recommended", "recommended"],
      ["Declined", "declined"],
    ],
  },
];

export const JOB_TYPE_SEEDS: Array<{
  name: string;
  pipeline: string;
  default_employment_type: JobType["default_employment_type"];
}> = [
  {
    name: "Tech – permanent",
    pipeline: "Recruitment pipeline",
    default_employment_type: "permanent",
  },
  {
    name: "Contract / interim",
    pipeline: "Recruitment pipeline",
    default_employment_type: "contract",
  },
  {
    name: "Executive search",
    pipeline: "Recruitment pipeline",
    default_employment_type: "permanent",
  },
  {
    name: "In-house role",
    pipeline: "Recruitment pipeline",
    default_employment_type: "permanent",
  },
];

const CREATED_AT = "2025-01-01T00:00:00.000Z";

export const generatePipelines = (
  _: Db,
): {
  pipelines: Pipeline[];
  pipeline_stages: PipelineStage[];
  job_types: JobType[];
} => {
  const pipelines: Pipeline[] = [];
  const pipeline_stages: PipelineStage[] = [];
  PIPELINE_SEEDS.forEach((seed, pipelineIndex) => {
    const pipelineId = pipelineIndex + 1;
    pipelines.push({
      id: pipelineId,
      name: seed.name,
      description: seed.description,
      is_default: seed.is_default,
      archived_at: null,
      created_at: CREATED_AT,
    });
    seed.stages.forEach(([name, kind, slaDays], position) => {
      pipeline_stages.push({
        id: pipeline_stages.length + 1,
        pipeline_id: pipelineId,
        name,
        kind,
        position,
        color: null,
        sla_days: slaDays ?? null,
        created_at: CREATED_AT,
      });
    });
  });
  const job_types: JobType[] = JOB_TYPE_SEEDS.map((seed, index) => ({
    id: index + 1,
    name: seed.name,
    pipeline_id: pipelines.find((pipeline) => pipeline.name === seed.pipeline)!
      .id,
    default_employment_type: seed.default_employment_type,
    archived_at: null,
    created_at: CREATED_AT,
  }));
  return { pipelines, pipeline_stages, job_types };
};
