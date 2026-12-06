import { useTranslate } from "ra-core";

import { candidateName } from "./candidateName";
import { StageDialogFrame } from "./StageDialogFrame";
import type { StageDialogProps } from "./types";

/**
 * Placeholder: confirms the move without an offer. E07 replaces it with the
 * Offer dialog (flows.md §4).
 */
export const OfferDialog = ({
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
      title={translate("crm.stage_move.offer_title", {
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
