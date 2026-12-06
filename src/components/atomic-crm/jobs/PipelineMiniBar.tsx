import type { Identifier } from "ra-core";

import { getMiniBarSegments } from "./jobModel";
import { useStagesByPipeline } from "./useStagesByPipeline";

export interface PipelineMiniBarProps {
  pipelineId: Identifier;
  stageCounts: Record<string, number> | null | undefined;
}

/**
 * One segment per non-rejected stage of the job's pipeline, in stage order,
 * showing how many candidates sit in it (jobs_summary.stage_counts).
 */
export const PipelineMiniBar = ({
  pipelineId,
  stageCounts,
}: PipelineMiniBarProps) => {
  const stagesByPipeline = useStagesByPipeline();
  const segments = getMiniBarSegments(
    stagesByPipeline.get(String(pipelineId)) ?? [],
    stageCounts,
  );
  if (segments.length === 0) return null;
  return (
    <ol className="flex gap-0.5" aria-label="pipeline">
      {segments.map((segment) => (
        <li
          key={segment.stageId}
          title={`${segment.name}: ${segment.count}`}
          aria-label={`${segment.name}: ${segment.count}`}
          className={
            "flex h-5 min-w-6 items-center justify-center rounded-sm px-1 text-xs tabular-nums " +
            (segment.count > 0
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-muted-foreground")
          }
        >
          {segment.count}
        </li>
      ))}
    </ol>
  );
};
