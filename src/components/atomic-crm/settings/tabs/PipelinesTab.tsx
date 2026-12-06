import { useGetList, useTranslate } from "ra-core";
import { Badge } from "@/components/ui/badge";

import type { Pipeline, PipelineStage } from "../../types";
import { SettingsSection } from "./SettingsSection";

/**
 * Read-only stub: lists pipelines and their stages. E02 replaces it with the
 * stage editor (docs/design/pipelines.md, Settings UI).
 */
export const PipelinesTab = () => {
  const translate = useTranslate();
  const { data: pipelines } = useGetList<Pipeline>("pipelines", {
    pagination: { page: 1, perPage: 100 },
    sort: { field: "id", order: "ASC" },
  });
  const { data: stages } = useGetList<PipelineStage>("pipeline_stages", {
    pagination: { page: 1, perPage: 500 },
    sort: { field: "position", order: "ASC" },
  });
  return (
    <SettingsSection title="resources.pipelines.name">
      {pipelines?.map((pipeline) => (
        <div key={pipeline.id} className="space-y-2">
          <div className="flex items-center gap-2">
            <h3 className="font-medium">{pipeline.name}</h3>
            {pipeline.is_default ? (
              <Badge variant="secondary">
                {translate("resources.pipelines.default")}
              </Badge>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-1">
            {stages
              ?.filter((stage) => stage.pipeline_id === pipeline.id)
              .map((stage) => (
                <Badge key={stage.id} variant="outline">
                  {stage.name}
                </Badge>
              ))}
          </div>
        </div>
      ))}
    </SettingsSection>
  );
};
