import { useState } from "react";
import { useNotify } from "ra-core";

import { useApplicationTranslate } from "../useApplicationTranslate";
import { candidateName } from "./candidateName";
import { InterviewFields } from "./InterviewFields";
import { defaultInterviewValues, isInterviewFormValid } from "./interviewForm";
import { StageDialogFrame } from "./StageDialogFrame";
import type { StageDialogProps } from "./types";
import { useScheduleInterview } from "./useScheduleInterview";

/**
 * "Schedule interview" dialog shown when a card enters an interview stage
 * (flows.md §3): Schedule creates the interview for the target stage, then
 * the card moves; Skip moves without one.
 */
export const InterviewDialog = ({
  application,
  toStage,
  skippable,
  isBusy,
  onConfirm,
  onSkip,
  onCancel,
}: StageDialogProps) => {
  const t = useApplicationTranslate();
  const notify = useNotify();
  const scheduleInterview = useScheduleInterview();
  const [values, setValues] = useState(() => defaultInterviewValues());
  const [isSaving, setIsSaving] = useState(false);

  const handleConfirm = async () => {
    setIsSaving(true);
    try {
      await scheduleInterview(values, {
        application,
        stageId: toStage.id,
        saveNotes: false,
      });
      const notes = values.notes.trim();
      onConfirm({ note: notes ? { text: notes, type: "meeting" } : undefined });
    } catch (error: unknown) {
      notify(
        error instanceof Error ? error.message : "ra.notification.http_error",
        { type: "error" },
      );
      setIsSaving(false);
    }
  };

  return (
    <StageDialogFrame
      title={t("schedule_title", { name: candidateName(application) })}
      description={t("schedule_body")}
      skippable={skippable}
      isBusy={isSaving || isBusy}
      onSkip={onSkip}
      onCancel={onCancel}
      confirmLabel={t("schedule")}
      skipLabel={t("skip")}
      confirmDisabled={!isInterviewFormValid(values)}
      onConfirm={handleConfirm}
    >
      <InterviewFields
        values={values}
        onChange={setValues}
        unitId={application.unit_id}
      />
    </StageDialogFrame>
  );
};
