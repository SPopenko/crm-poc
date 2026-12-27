import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { useConfigurationContext } from "../../root/ConfigurationContext";
import { useApplicationTranslate } from "../useApplicationTranslate";
import { candidateName } from "./candidateName";
import { StageDialogFrame } from "./StageDialogFrame";
import type { StageDialogProps } from "./types";

/**
 * Rejection modal (flows.md §2): a reason from Settings is required, the note
 * is optional and saved as a note on the application.
 */
export const RejectDialog = ({
  application,
  skippable,
  isBusy,
  onConfirm,
  onSkip,
  onCancel,
}: StageDialogProps) => {
  const t = useApplicationTranslate();
  const { rejectionReasons } = useConfigurationContext();
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  return (
    <StageDialogFrame
      title={t("reject_title", {
        name: candidateName(application),
        vacancy: application.vacancy_title ?? "",
      })}
      skippable={skippable}
      isBusy={isBusy}
      onSkip={onSkip}
      onCancel={onCancel}
      confirmLabel={t("reject")}
      confirmDisabled={!reason}
      onConfirm={() =>
        onConfirm({
          rejectionReason: reason,
          note: note.trim() ? { text: note.trim() } : undefined,
        })
      }
    >
      <div className="space-y-2">
        <Label htmlFor="rejection-reason">
          {t("rejection_reason")}
          <span aria-hidden="true"> *</span>
        </Label>
        <select
          id="rejection-reason"
          required
          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        >
          <option value="" />
          {rejectionReasons.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
        <Label htmlFor="rejection-note">{t("rejection_note")}</Label>
        <Textarea
          id="rejection-note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>
    </StageDialogFrame>
  );
};
