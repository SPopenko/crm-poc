import { useState } from "react";
import { useDataProvider, useNotify, useRefresh } from "ra-core";

import type { Interview } from "../../types";
import { useApplicationTranslate } from "../useApplicationTranslate";
import { StageDialogFrame } from "./StageDialogFrame";

/** Asks before cancelling: a cancelled interview is not scheduled again */
export const CancelInterviewDialog = ({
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
  const [isSaving, setIsSaving] = useState(false);

  const handleConfirm = async () => {
    setIsSaving(true);
    try {
      await dataProvider.update<Interview>("interviews", {
        id: interview.id,
        data: { status: "cancelled" },
        previousData: interview,
      });
      notify(t("interview_cancelled"), { type: "success" });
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
      title={t("cancel_interview_title", { name: candidateName })}
      description={t("cancel_interview_body")}
      skippable={false}
      onSkip={onClose}
      onCancel={onClose}
      cancelLabel={t("keep_interview")}
      confirmLabel={t("cancel_interview")}
      confirmDisabled={isSaving}
      onConfirm={handleConfirm}
    />
  );
};
