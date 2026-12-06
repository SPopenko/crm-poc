import { useState } from "react";
import { useTranslate } from "ra-core";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { useConfigurationContext } from "../../root/ConfigurationContext";
import { candidateName } from "./candidateName";
import { StageDialogFrame } from "./StageDialogFrame";
import type { StageDialogProps } from "./types";

/**
 * Placeholder: reason (required) and optional note. E06 replaces it with the
 * real rejection modal.
 */
export const RejectDialog = ({
  application,
  skippable,
  onConfirm,
  onSkip,
  onCancel,
}: StageDialogProps) => {
  const translate = useTranslate();
  const { rejectionReasons } = useConfigurationContext();
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  return (
    <StageDialogFrame
      title={translate("crm.stage_move.reject_title", {
        name: candidateName(application),
        job: application.job_title ?? "",
      })}
      skippable={skippable}
      onSkip={onSkip}
      onCancel={onCancel}
      confirmDisabled={!reason}
      onConfirm={() =>
        onConfirm({
          rejectionReason: reason,
          note: note ? { text: note } : undefined,
        })
      }
    >
      <div className="space-y-2">
        <Label htmlFor="rejection-reason">
          {translate("crm.stage_move.rejection_reason")}
        </Label>
        <select
          id="rejection-reason"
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
        <Label htmlFor="rejection-note">
          {translate("crm.stage_move.note")}
        </Label>
        <Textarea
          id="rejection-note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>
    </StageDialogFrame>
  );
};
