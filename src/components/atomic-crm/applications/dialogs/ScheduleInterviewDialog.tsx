import { useState } from "react";
import { useNotify, useRefresh } from "ra-core";

import type { ApplicationSummary } from "../../types";
import { useApplicationTranslate } from "../useApplicationTranslate";
import { candidateName } from "./candidateName";
import { InterviewFields } from "./InterviewFields";
import { defaultInterviewValues, isInterviewFormValid } from "./interviewForm";
import { StageDialogFrame } from "./StageDialogFrame";
import { useScheduleInterview } from "./useScheduleInterview";

/**
 * "Schedule interview" from the application panel: the interview belongs to
 * the application's current stage and the card does not move.
 */
export const ScheduleInterviewDialog = ({
  application,
  onClose,
}: {
  application: ApplicationSummary;
  onClose: () => void;
}) => {
  const t = useApplicationTranslate();
  const notify = useNotify();
  const refresh = useRefresh();
  const scheduleInterview = useScheduleInterview();
  const [values, setValues] = useState(() => defaultInterviewValues());
  const [isSaving, setIsSaving] = useState(false);

  const handleConfirm = async () => {
    setIsSaving(true);
    try {
      await scheduleInterview(values, {
        application,
        stageId: application.stage_id,
      });
      notify(t("interview_scheduled"), { type: "success" });
      refresh();
      onClose();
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
      description={application.vacancy_title}
      skippable={false}
      onSkip={onClose}
      onCancel={onClose}
      confirmLabel={t("schedule")}
      isBusy={isSaving}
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
