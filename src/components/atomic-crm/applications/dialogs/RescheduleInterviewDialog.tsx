import { useState } from "react";
import { useDataProvider, useNotify, useRefresh } from "ra-core";

import type { Interview } from "../../types";
import { useApplicationTranslate } from "../useApplicationTranslate";
import { DateTimeFields } from "./DateTimeFields";
import {
  isInterviewFormValid,
  rescheduledAt,
  toLocalDateTime,
} from "./interviewForm";
import { StageDialogFrame } from "./StageDialogFrame";

/** Moves a scheduled interview to another date and time (flows.md §3) */
export const RescheduleInterviewDialog = ({
  interview,
  candidateName,
  onClose,
}: {
  interview: Interview;
  candidateName: string;
  onClose: () => void;
}) => {
  const t = useApplicationTranslate();
  const notify = useNotify();
  const refresh = useRefresh();
  const dataProvider = useDataProvider();
  const [values, setValues] = useState(() =>
    toLocalDateTime(interview.scheduled_at),
  );
  const [isSaving, setIsSaving] = useState(false);

  const handleConfirm = async () => {
    setIsSaving(true);
    try {
      await dataProvider.update<Interview>("interviews", {
        id: interview.id,
        data: {
          scheduled_at: rescheduledAt(values, interview.scheduled_at),
        },
        previousData: interview,
      });
      notify(t("interview_rescheduled"), { type: "success" });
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
      title={t("reschedule_title", { name: candidateName })}
      skippable={false}
      onSkip={onClose}
      onCancel={onClose}
      confirmLabel={t("reschedule")}
      confirmDisabled={!isInterviewFormValid(values)}
      isBusy={isSaving}
      onConfirm={handleConfirm}
    >
      <div className="grid grid-cols-2 gap-3">
        <DateTimeFields values={values} onChange={setValues} />
      </div>
    </StageDialogFrame>
  );
};
