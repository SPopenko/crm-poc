import { useGetList, type RaRecord, type SortPayload } from "ra-core";

import type { PipelineStage } from "../types";
import { scopeFilter, useDashboardScope } from "./useDashboardScope";

const MAX_STAGES = 1000;

/** Every pipeline stage, in position order (a small table) */
export const usePipelineStages = () =>
  useGetList<PipelineStage>("pipeline_stages", {
    pagination: { page: 1, perPage: MAX_STAGES },
    sort: { field: "position", order: "ASC" },
  });

/**
 * Rows of the vacancies in scope ("Mine" means the vacancies I recruit for),
 * from a view that carries vacancy_staff_id. The database filters and counts, so
 * `total` is right at any data size; `perPage` only limits the rows shown.
 */
export const useScopedList = <T extends RaRecord>(
  resource: string,
  {
    filter,
    sort = { field: "id", order: "ASC" },
    perPage = 1,
  }: {
    filter: Record<string, unknown>;
    sort?: SortPayload;
    /** Leave out when only the count matters */
    perPage?: number;
  },
) => {
  const { staffId, isReady } = useDashboardScope();
  const result = useGetList<T>(
    resource,
    {
      pagination: { page: 1, perPage },
      sort,
      filter: { ...filter, ...scopeFilter("vacancy_staff_id", staffId) },
    },
    { enabled: isReady },
  );
  return { ...result, isPending: result.isPending || !isReady };
};
