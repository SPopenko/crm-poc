import { Droppable } from "@hello-pangea/dnd";
import { ChevronLeft } from "lucide-react";
import { useTranslate } from "ra-core";
import { cn } from "@/lib/utils";

import { STAGE_KIND_DEFINITIONS } from "../../pipelines/stageKinds";
import type { ApplicationSummary, Job, PipelineStage } from "../../types";
import { ApplicationCard } from "./ApplicationCard";

export interface PipelineColumnProps {
  stage: PipelineStage;
  /** Cards to display (already filtered) */
  cards: ApplicationSummary[];
  /** Cards in the stage, unfiltered */
  total: number;
  offerSalaries: Record<string, number>;
  isDragDisabled: boolean;
  showStageSelect: boolean;
  pipelineId: Job["pipeline_id"];
  onOpen: (application: ApplicationSummary) => void;
  /** Rejected column only: collapse back to a strip */
  onCollapse?: () => void;
}

/** One stage of the job board: header (name, count, kind icon, SLA) and cards */
export const PipelineColumn = ({
  stage,
  cards,
  total,
  offerSalaries,
  isDragDisabled,
  showStageSelect,
  pipelineId,
  onOpen,
  onCollapse,
}: PipelineColumnProps) => {
  const translate = useTranslate();
  const KindIcon = STAGE_KIND_DEFINITIONS[stage.kind].icon;
  return (
    <section
      aria-label={stage.name}
      data-stage-id={String(stage.id)}
      className="flex w-64 shrink-0 flex-col rounded-lg bg-muted/60 p-2"
    >
      <header className="mb-2 flex items-center gap-1.5 px-1 text-sm">
        <KindIcon
          className="size-3.5 shrink-0 text-muted-foreground"
          aria-label={translate(STAGE_KIND_DEFINITIONS[stage.kind].label)}
        />
        <h3 className="truncate font-medium">{stage.name}</h3>
        <span
          className="text-muted-foreground"
          aria-label={translate("crm.board.count", {
            smart_count: total,
            _: `${total} candidates`,
          })}
        >
          {total}
        </span>
        {stage.sla_days ? (
          <span className="ml-auto text-xs text-muted-foreground">
            {translate("crm.board.sla", {
              days: stage.sla_days,
              _: `SLA ${stage.sla_days}d`,
            })}
          </span>
        ) : null}
        {onCollapse ? (
          <button
            type="button"
            onClick={onCollapse}
            className={cn(
              "rounded p-0.5 text-muted-foreground hover:bg-background",
              !stage.sla_days && "ml-auto",
            )}
            aria-label={translate("crm.board.collapse", {
              _: "Collapse",
            })}
          >
            <ChevronLeft className="size-4" />
          </button>
        ) : null}
      </header>
      <Droppable droppableId={String(stage.id)}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            role="list"
            className={cn(
              "flex min-h-24 flex-1 flex-col gap-2 rounded-md transition-colors",
              snapshot.isDraggingOver && "bg-muted",
            )}
          >
            {cards.map((application, index) => (
              <ApplicationCard
                key={application.id}
                application={application}
                stage={stage}
                index={index}
                offerSalary={offerSalaries[String(application.id)]}
                isDragDisabled={isDragDisabled}
                showStageSelect={showStageSelect}
                pipelineId={pipelineId}
                onOpen={onOpen}
              />
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </section>
  );
};

/** The rejected stage, collapsed to a narrow strip with its count */
export const CollapsedColumn = ({
  stage,
  total,
  onExpand,
}: {
  stage: PipelineStage;
  total: number;
  onExpand: () => void;
}) => {
  const translate = useTranslate();
  return (
    <Droppable droppableId={String(stage.id)}>
      {(provided, snapshot) => (
        <button
          ref={provided.innerRef}
          {...provided.droppableProps}
          type="button"
          onClick={onExpand}
          aria-label={translate("crm.board.expand_stage", {
            name: stage.name,
            smart_count: total,
            _: `Show ${stage.name} (${total})`,
          })}
          className={cn(
            "flex w-10 shrink-0 flex-col items-center gap-2 rounded-lg bg-muted/60 py-3 text-sm text-muted-foreground hover:bg-muted",
            snapshot.isDraggingOver && "bg-muted ring-2 ring-ring",
          )}
        >
          <span className="font-medium">{total}</span>
          <span className="[writing-mode:vertical-rl]">{stage.name}</span>
          <span className="hidden">{provided.placeholder}</span>
        </button>
      )}
    </Droppable>
  );
};
