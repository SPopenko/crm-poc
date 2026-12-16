import type { Pipeline, PipelineStage, StageKind } from "../../../types";
import type { Db } from "./types";

type StageSeed = [name: string, kind: StageKind, slaDays?: number];

/**
 * The single v1.1 pipeline, identical to the one the v11_foundation migration
 * inserts in Supabase.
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

const CREATED_AT = "2025-01-01T00:00:00.000Z";

export const generatePipelines = (
  _: Db,
): {
  pipelines: Pipeline[];
  pipeline_stages: PipelineStage[];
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
  return { pipelines, pipeline_stages };
};
