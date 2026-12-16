import type {
  JobType,
  Pipeline,
  PipelineStage,
  StageKind,
} from "@/components/atomic-crm/types";
import type { Db } from "@/components/atomic-crm/providers/fakerest/dataGenerator/types";

type StageSeed = [name: string, kind: StageKind, slaDays?: number];

/**
 * The v1 pipelines and job types (three pipelines, old stage kinds, SLAs). The
 * v1 UI tests still run on them through createCrmDb; story #86 removes both
 * together with the v1 UI. v1.1 tests build their db with generatePipelines.
 */
export const LEGACY_PIPELINE_SEEDS: Array<{
  name: string;
  description: string;
  is_default: boolean;
  stages: StageSeed[];
}> = [
  {
    name: "Agency – tech",
    description:
      "Agency recruiting for tech roles, with a client submission step",
    is_default: true,
    stages: [
      ["Sourced", "active"],
      ["Screening", "active"],
      ["Tech test", "active", 7],
      ["Submitted to client", "submitted"],
      ["Client interview", "interview"],
      ["Offer", "offer"],
      ["Placed", "placed"],
      ["Rejected", "rejected"],
    ],
  },
  {
    name: "Executive search",
    description:
      "Retained search: research, longlist, shortlist, two interview rounds, references",
    is_default: false,
    stages: [
      ["Research", "active"],
      ["Longlist", "active"],
      ["Shortlist", "submitted"],
      ["First interview", "interview"],
      ["Final interview", "interview"],
      ["References", "active"],
      ["Offer", "offer"],
      ["Placed", "placed"],
      ["Rejected", "rejected"],
    ],
  },
  {
    name: "In-house hiring",
    description: "Direct hiring without a client submission step",
    is_default: false,
    stages: [
      ["Applied", "active"],
      ["Phone screen", "active", 3],
      ["Onsite", "interview"],
      ["Offer", "offer"],
      ["Hired", "placed"],
      ["Rejected", "rejected"],
    ],
  },
];

export const LEGACY_JOB_TYPE_SEEDS: Array<{
  name: string;
  pipeline: string;
  default_employment_type: JobType["default_employment_type"];
}> = [
  {
    name: "Tech – permanent",
    pipeline: "Agency – tech",
    default_employment_type: "permanent",
  },
  {
    name: "Contract / interim",
    pipeline: "Agency – tech",
    default_employment_type: "contract",
  },
  {
    name: "Executive search",
    pipeline: "Executive search",
    default_employment_type: "permanent",
  },
  {
    name: "In-house role",
    pipeline: "In-house hiring",
    default_employment_type: "permanent",
  },
];

const CREATED_AT = "2025-01-01T00:00:00.000Z";

export const generateLegacyPipelines = (
  _: Db,
): {
  pipelines: Pipeline[];
  pipeline_stages: PipelineStage[];
  job_types: JobType[];
} => {
  const pipelines: Pipeline[] = [];
  const pipeline_stages: PipelineStage[] = [];
  LEGACY_PIPELINE_SEEDS.forEach((seed, pipelineIndex) => {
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
  const job_types: JobType[] = LEGACY_JOB_TYPE_SEEDS.map((seed, index) => ({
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
