import { useGetList, useTranslate } from "ra-core";

import { sortStagesForBoard } from "../pipelines/stageKinds";
import type { ApplicationSummary, Vacancy, PipelineStage } from "../types";
import { useApplicationPermissions } from "./useApplicationPermissions";
import { useStageMove } from "./useStageMove";

/** Moves an application to another stage of its vacancy's pipeline, through useStageMove */
export const ApplicationStageSelect = ({
  application,
  pipelineId,
}: {
  application: ApplicationSummary;
  pipelineId: Vacancy["pipeline_id"];
}) => {
  const translate = useTranslate();
  const { requestMove, dialog, isMoving } = useStageMove();
  const { canWork } = useApplicationPermissions(application);
  const { data: stages } = useGetList<PipelineStage>("pipeline_stages", {
    filter: { pipeline_id: pipelineId },
    pagination: { page: 1, perPage: 100 },
    sort: { field: "position", order: "ASC" },
  });
  return (
    <>
      <select
        aria-label={translate("crm.stage_move.move_to_label", {
          name: [application.first_name, application.last_name]
            .filter(Boolean)
            .join(" "),
        })}
        className="w-full rounded-md border bg-background px-2 py-1 text-xs"
        value={String(application.stage_id)}
        disabled={isMoving || !canWork}
        onChange={(event) => {
          const toStage = stages?.find(
            (stage) => String(stage.id) === event.target.value,
          );
          if (toStage) {
            void requestMove({ application, toStage });
          }
        }}
      >
        {sortStagesForBoard(stages ?? []).map((stage) => (
          <option key={stage.id} value={String(stage.id)}>
            {stage.name}
          </option>
        ))}
      </select>
      {dialog}
    </>
  );
};
