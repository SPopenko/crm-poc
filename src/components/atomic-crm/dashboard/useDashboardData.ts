import { useGetList } from "ra-core";
import { useMemo } from "react";

import type { ApplicationSummary, PipelineStage } from "../types";
import { scopeFilter, useDashboardScope } from "./useDashboardScope";

const MAX_ROWS = 1000;

/** Every pipeline stage, in position order (a small table) */
export const usePipelineStages = () =>
  useGetList<PipelineStage>("pipeline_stages", {
    pagination: { page: 1, perPage: MAX_ROWS },
    sort: { field: "position", order: "ASC" },
  });

/**
 * Applications of the jobs in scope: "Mine" means the jobs I recruit for.
 * Widgets share this query (same key), so it is fetched once.
 */
export const useScopedApplications = () => {
  const { salesId, isReady } = useDashboardScope();
  const result = useGetList<ApplicationSummary>(
    "applications_summary",
    {
      pagination: { page: 1, perPage: MAX_ROWS },
      sort: { field: "id", order: "ASC" },
      filter: scopeFilter("job_sales_id", salesId),
    },
    { enabled: isReady },
  );
  const byId = useMemo(
    () =>
      new Map(
        (result.data ?? []).map((application) => [
          String(application.id),
          application,
        ]),
      ),
    [result.data],
  );
  return { ...result, isPending: result.isPending || !isReady, byId };
};
