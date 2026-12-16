import { isDeclinedKind } from "../../pipelines/stageKinds";
import type {
  DraggableProvided,
  DraggableStateSnapshot,
} from "@hello-pangea/dnd";
import { Draggable } from "@hello-pangea/dnd";
import { CalendarClock, HandCoins, Send } from "lucide-react";
import { useLocaleState, useTranslate } from "ra-core";
import { Link } from "react-router";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import { ApplicationStageSelect } from "../../applications/ApplicationStageSelect";
import { Avatar } from "../../contacts/Avatar";
import type {
  ApplicationSummary,
  Contact,
  Job,
  PipelineStage,
} from "../../types";

export interface ApplicationCardProps {
  application: ApplicationSummary;
  stage: PipelineStage;
  index: number;
  /** Salary of the candidate's live offer, shown in offer stages */
  offerSalary?: number;
  /** Drag disabled (e.g. while the board is filtered) */
  isDragDisabled: boolean;
  /** Mobile: a stage select replaces drag and drop */
  showStageSelect: boolean;
  pipelineId: Job["pipeline_id"];
  onOpen: (application: ApplicationSummary) => void;
}

/** A draggable candidate card of the job board */
export const ApplicationCard = (props: ApplicationCardProps) => (
  <Draggable
    draggableId={String(props.application.id)}
    index={props.index}
    isDragDisabled={props.isDragDisabled}
  >
    {(provided, snapshot) => (
      <ApplicationCardContent
        {...props}
        provided={provided}
        snapshot={snapshot}
      />
    )}
  </Draggable>
);

const formatDate = (value: string, locale: string) =>
  new Date(value).toLocaleDateString(locale, {
    month: "short",
    day: "numeric",
  });

const formatMoney = (value: number, locale: string) =>
  value.toLocaleString(locale, { notation: "compact" });

export const ApplicationCardContent = ({
  application,
  stage,
  offerSalary,
  showStageSelect,
  pipelineId,
  onOpen,
  provided,
  snapshot,
}: ApplicationCardProps & {
  provided?: DraggableProvided;
  snapshot?: DraggableStateSnapshot;
}) => {
  const translate = useTranslate();
  const [locale = "en"] = useLocaleState();
  const name = [application.first_name, application.last_name]
    .filter(Boolean)
    .join(" ");
  const days = application.days_in_stage ?? 0;
  const details = [
    application.civilian_job || application.title,
    application.city || application.location,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <div
      ref={provided?.innerRef}
      {...provided?.draggableProps}
      {...provided?.dragHandleProps}
      role="listitem"
      aria-label={name}
      data-application-id={String(application.id)}
      onClick={() => onOpen(application)}
      className={cn(
        "cursor-pointer space-y-2 rounded-md border bg-background p-2 text-sm transition-shadow",
        snapshot?.isDragging
          ? "rotate-1 shadow-lg"
          : "shadow-sm hover:shadow-md",
      )}
    >
      <div className="flex items-start gap-2">
        <Avatar
          record={application as unknown as Contact}
          width={25}
          height={25}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <Link
              to={`/jobs/${application.job_id}/show?application=${application.id}`}
              onClick={(event) => event.stopPropagation()}
              className="truncate font-medium hover:underline"
            >
              {name}
            </Link>
            {application.submitted_at ? (
              <Send
                className="size-3 shrink-0 text-muted-foreground"
                aria-label={translate("crm.board.submitted", {
                  _: "Submitted to the client",
                })}
              />
            ) : null}
          </div>
          {details ? (
            <div className="truncate text-xs text-muted-foreground">
              {details}
            </div>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1 text-xs">
        <span
          title={translate("resources.applications.days_in_stage", {
            smart_count: days,
          })}
          className="rounded bg-muted px-1.5 py-0.5 text-muted-foreground"
        >
          {translate("crm.board.days_short", {
            days,
            _: `${days}d`,
          })}
        </span>
        {application.next_interview_at ? (
          <Badge variant="outline" className="gap-1">
            <CalendarClock className="size-3" />
            {formatDate(application.next_interview_at, locale)}
          </Badge>
        ) : null}
        {stage.kind === "offer" && offerSalary != null ? (
          <Badge variant="outline" className="gap-1">
            <HandCoins className="size-3" />
            {formatMoney(offerSalary, locale)}
          </Badge>
        ) : null}
      </div>
      {isDeclinedKind(stage.kind) && application.rejection_reason ? (
        <div className="text-xs text-muted-foreground italic">
          {application.rejection_reason}
        </div>
      ) : null}
      {showStageSelect ? (
        <div onClick={(event) => event.stopPropagation()}>
          <ApplicationStageSelect
            application={application}
            pipelineId={pipelineId}
          />
        </div>
      ) : null}
    </div>
  );
};
