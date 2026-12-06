import type { Identifier } from "ra-core";
import { useGetList, useRecordContext, useTranslate } from "ra-core";

import { ApplicationStageSelect } from "../../applications/ApplicationStageSelect";
import { sortStagesForBoard } from "../../pipelines/stageKinds";
import type {
  ApplicationSummary,
  JobSummary,
  PipelineStage,
} from "../../types";

/**
 * Slot owned by E05 (Kanban): the job's pipeline board. This stub shows one
 * column per stage, with a stage select on each card instead of drag and drop.
 */
export const JobPipelineBoard = ({
  onOpenApplication,
}: {
  onOpenApplication: (applicationId: Identifier) => void;
}) => {
  const translate = useTranslate();
  const job = useRecordContext<JobSummary>();
  const { data: stages } = useGetList<PipelineStage>(
    "pipeline_stages",
    {
      filter: { pipeline_id: job?.pipeline_id },
      pagination: { page: 1, perPage: 100 },
      sort: { field: "position", order: "ASC" },
    },
    { enabled: job != null },
  );
  const { data: applications } = useGetList<ApplicationSummary>(
    "applications_summary",
    {
      filter: { job_id: job?.id },
      pagination: { page: 1, perPage: 500 },
      sort: { field: "index", order: "ASC" },
    },
    { enabled: job != null },
  );
  if (!job || !stages) return null;
  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {sortStagesForBoard(stages).map((stage) => {
        const cards = (applications ?? []).filter(
          (application) => String(application.stage_id) === String(stage.id),
        );
        return (
          <section
            key={stage.id}
            aria-label={stage.name}
            className="w-56 shrink-0 rounded-md bg-muted p-2"
          >
            <h3 className="mb-2 flex justify-between text-sm font-medium">
              <span>{stage.name}</span>
              <span className="text-muted-foreground">{cards.length}</span>
            </h3>
            <div className="space-y-2">
              {cards.map((application) => (
                <div
                  key={application.id}
                  className="space-y-1 rounded-md bg-background p-2 text-sm shadow-sm"
                >
                  <button
                    type="button"
                    className="text-left font-medium hover:underline"
                    onClick={() => onOpenApplication(application.id)}
                  >
                    {[application.first_name, application.last_name]
                      .filter(Boolean)
                      .join(" ")}
                  </button>
                  <div className="text-xs text-muted-foreground">
                    {translate("resources.applications.days_in_stage", {
                      smart_count: application.days_in_stage ?? 0,
                    })}
                  </div>
                  <ApplicationStageSelect
                    application={application}
                    pipelineId={job.pipeline_id}
                  />
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
};
