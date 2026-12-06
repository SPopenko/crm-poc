import { useGetList } from "ra-core";

import type { JobType, Pipeline } from "../../types";
import { SettingsSection } from "./SettingsSection";

/** Read-only stub: E02 replaces it with the editable job types table */
export const JobTypesTab = () => {
  const { data: jobTypes } = useGetList<JobType>("job_types", {
    pagination: { page: 1, perPage: 100 },
    sort: { field: "name", order: "ASC" },
  });
  const { data: pipelines } = useGetList<Pipeline>("pipelines", {
    pagination: { page: 1, perPage: 100 },
    sort: { field: "id", order: "ASC" },
  });
  return (
    <SettingsSection title="resources.job_types.name">
      <ul className="space-y-1">
        {jobTypes?.map((jobType) => (
          <li key={jobType.id} className="flex justify-between">
            <span>{jobType.name}</span>
            <span className="text-muted-foreground">
              {pipelines?.find(
                (pipeline) => pipeline.id === jobType.pipeline_id,
              )?.name ?? ""}
            </span>
          </li>
        ))}
      </ul>
    </SettingsSection>
  );
};
