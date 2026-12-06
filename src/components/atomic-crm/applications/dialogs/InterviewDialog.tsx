import { useTranslate } from "ra-core";

import { candidateName } from "./candidateName";
import { StageDialogFrame } from "./StageDialogFrame";
import type { StageDialogProps } from "./types";

/**
 * Placeholder: confirms the move without scheduling. E06 replaces it with the
 * "Schedule interview" dialog (flows.md §3).
 */
export const InterviewDialog = ({
  application,
  toStage,
  skippable,
  onConfirm,
  onSkip,
  onCancel,
}: StageDialogProps) => {
  const translate = useTranslate();
  return (
    <StageDialogFrame
      title={translate("crm.stage_move.interview_title", {
        name: candidateName(application),
      })}
      description={translate("crm.stage_move.move_to", { stage: toStage.name })}
      skippable={skippable}
      onSkip={onSkip}
      onCancel={onCancel}
      onConfirm={() => onConfirm({})}
    />
  );
};
