import { isDeclinedKind } from "../pipelines/stageKinds";
import { useState } from "react";
import { useGetList, useLocaleState, useRefresh } from "ra-core";
import { CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";

import type { ApplicationSummary, Interview, PipelineStage } from "../types";
import { findNextStage } from "./applicationHistory";
import { CancelInterviewDialog } from "./dialogs/CancelInterviewDialog";
import { candidateName } from "./dialogs/candidateName";
import { RescheduleInterviewDialog } from "./dialogs/RescheduleInterviewDialog";
import { LogOutcomeDialog } from "./dialogs/LogOutcomeDialog";
import { ScheduleInterviewDialog } from "./dialogs/ScheduleInterviewDialog";
import { StageDialogFrame } from "./dialogs/StageDialogFrame";
import { useApplicationTranslate } from "./useApplicationTranslate";
import { useApplicationPermissions } from "./useApplicationPermissions";
import { useStageMove } from "./useStageMove";

/** Read-only stars for a 1-5 rating */
export const RatingStars = ({ rating }: { rating: number }) => {
  const t = useApplicationTranslate();
  return (
    <span
      role="img"
      aria-label={t("rating_label", { smart_count: rating })}
      className="text-amber-500"
    >
      {"★".repeat(rating)}
      <span className="text-muted-foreground">{"★".repeat(5 - rating)}</span>
    </span>
  );
};

/**
 * Interviews of the application (flows.md §3): list, "Schedule interview",
 * "Reschedule" and "Cancel" on scheduled ones, and "Log outcome" on past or
 * unlogged ones. An "advance" outcome offers the
 * next stage, a "reject" outcome opens the rejection modal.
 */
export const ApplicationInterviews = ({
  application,
  stages,
  now = new Date(),
}: {
  application: ApplicationSummary;
  stages: PipelineStage[];
  now?: Date;
}) => {
  const t = useApplicationTranslate();
  const [locale] = useLocaleState();
  const refresh = useRefresh();
  const { requestMove, dialog: moveDialog } = useStageMove();
  const { canWork } = useApplicationPermissions(application);
  const [isScheduling, setIsScheduling] = useState(false);
  const [logging, setLogging] = useState<Interview | null>(null);
  const [rescheduling, setRescheduling] = useState<Interview | null>(null);
  const [cancelling, setCancelling] = useState<Interview | null>(null);
  const [advanceTo, setAdvanceTo] = useState<PipelineStage | null>(null);
  const { data: interviews } = useGetList<Interview>("interviews", {
    filter: { application_id: application.id },
    pagination: { page: 1, perPage: 100 },
    sort: { field: "scheduled_at", order: "ASC" },
  });
  const name = candidateName(application);
  // a declined application has no interview ahead of it
  const isDeclined = isDeclinedKind(application.stage_kind);

  const handleOutcome = (interview: Interview) => {
    setLogging(null);
    refresh();
    if (interview.status !== "completed") return;
    if (interview.outcome === "advance") {
      const next = findNextStage(stages, application.stage_id);
      if (next) setAdvanceTo(next);
    } else if (interview.outcome === "reject") {
      const rejected = stages.find((stage) => isDeclinedKind(stage.kind));
      if (rejected && !isDeclinedKind(application.stage_kind)) {
        void requestMove({ application, toStage: rejected });
      }
    }
  };

  return (
    <section
      aria-labelledby="application-interviews-title"
      className="space-y-2"
    >
      <div className="flex items-center justify-between">
        <h3 id="application-interviews-title" className="font-medium">
          {t("interviews")}
        </h3>
        {canWork && !isDeclined ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsScheduling(true)}
          >
            <CalendarPlus className="h-4 w-4" />
            {t("schedule_interview")}
          </Button>
        ) : null}
      </div>
      {!interviews?.length ? (
        <p className="text-muted-foreground">{t("no_interviews")}</p>
      ) : (
        <ul className="space-y-2">
          {interviews.map((interview) => {
            const scheduledAt = new Date(interview.scheduled_at);
            const canLog =
              interview.status === "scheduled" ? scheduledAt <= now : false;
            // an outcome can be corrected, but nothing happened yet at an
            // interview cancelled ahead of its time
            const canEditOutcome =
              interview.status !== "scheduled" &&
              !(interview.status === "cancelled" && scheduledAt > now);
            return (
              <li
                key={interview.id}
                aria-label={`${t("interviews")} ${scheduledAt.toLocaleString(locale)}`}
                className="space-y-1 rounded-md border p-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium">
                      {scheduledAt.toLocaleString(locale, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {interview.interviewers
                        ? t("with_contact_point", {
                            name: interview.interviewers,
                          })
                        : null}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs">
                    {t(`status_${interview.status}`)}
                  </span>
                </div>
                {interview.rating ? (
                  <RatingStars rating={interview.rating} />
                ) : null}
                {interview.outcome ? (
                  <div className="text-xs">
                    {t("outcome")}: {t(`outcome_${interview.outcome}`)}
                  </div>
                ) : null}
                {interview.feedback ? (
                  <p className="whitespace-pre-line text-sm">
                    {interview.feedback}
                  </p>
                ) : null}
                {canWork ? (
                  <div className="flex flex-wrap gap-2">
                    {canLog || canEditOutcome ? (
                      <Button
                        type="button"
                        variant={canLog ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setLogging(interview)}
                      >
                        {t("log_outcome")}
                      </Button>
                    ) : null}
                    {interview.status === "scheduled" ? (
                      <>
                        {isDeclined ? null : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setRescheduling(interview)}
                          >
                            {t("reschedule")}
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setCancelling(interview)}
                        >
                          {t("cancel_action")}
                        </Button>
                      </>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {isScheduling ? (
        <ScheduleInterviewDialog
          application={application}
          onClose={() => setIsScheduling(false)}
        />
      ) : null}
      {rescheduling ? (
        <RescheduleInterviewDialog
          interview={rescheduling}
          candidateName={name}
          onClose={() => setRescheduling(null)}
        />
      ) : null}
      {cancelling ? (
        <CancelInterviewDialog
          interview={cancelling}
          candidateName={name}
          onClose={() => setCancelling(null)}
        />
      ) : null}
      {logging ? (
        <LogOutcomeDialog
          interview={logging}
          candidateName={name}
          onClose={() => setLogging(null)}
          onSaved={handleOutcome}
        />
      ) : null}
      {advanceTo ? (
        <StageDialogFrame
          title={t("advance_title", { name, stage: advanceTo.name })}
          description={t("advance_body")}
          skippable={false}
          onSkip={() => setAdvanceTo(null)}
          onCancel={() => setAdvanceTo(null)}
          confirmLabel={t("move")}
          onConfirm={() => {
            const toStage = advanceTo;
            setAdvanceTo(null);
            void requestMove({ application, toStage });
          }}
        />
      ) : null}
      {moveDialog}
    </section>
  );
};
