import type { Identifier } from "ra-core";

import { getMiniBarSegments } from "./vacancyModel";
import { useStagesByPipeline } from "./useStagesByPipeline";

export interface PipelineMiniBarProps {
  pipelineId: Identifier;
  stageCounts: Record<string, number> | null | undefined;
  /** "N active": candidates still moving through the funnel */
  activeLabel: string;
}

/**
 * Candidates per stage as chips (stages without candidates are left out),
 * followed by the "N active" total, from vacancies_summary.stage_counts.
 */
export const PipelineMiniBar = ({
  pipelineId,
  stageCounts,
  activeLabel,
}: PipelineMiniBarProps) => {
  const stagesByPipeline = useStagesByPipeline();
  const segments = getMiniBarSegments(
    stagesByPipeline.get(String(pipelineId)) ?? [],
    stageCounts,
  ).filter((segment) => segment.count > 0);
  return (
    <ul className="flex flex-wrap items-center gap-1.5" aria-label="pipeline">
      {segments.map((segment) => (
        <li
          key={segment.stageId}
          title={segment.name}
          className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"
        >
          <b className="font-semibold text-foreground">{segment.count}</b>{" "}
          {segment.name}
        </li>
      ))}
      <li className="text-xs font-semibold">{activeLabel}</li>
    </ul>
  );
};
