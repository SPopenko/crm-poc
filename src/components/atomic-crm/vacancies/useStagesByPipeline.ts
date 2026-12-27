import { useMemo } from "react";
import { useGetList } from "ra-core";

import type { PipelineStage } from "../types";

/** All pipeline stages, grouped by pipeline (one cached query for the list) */
export const useStagesByPipeline = (): Map<string, PipelineStage[]> => {
  const { data } = useGetList<PipelineStage>("pipeline_stages", {
    pagination: { page: 1, perPage: 1000 },
    sort: { field: "position", order: "ASC" },
  });
  return useMemo(() => {
    const byPipeline = new Map<string, PipelineStage[]>();
    for (const stage of data ?? []) {
      const key = String(stage.pipeline_id);
      byPipeline.set(key, [...(byPipeline.get(key) ?? []), stage]);
    }
    return byPipeline;
  }, [data]);
};
