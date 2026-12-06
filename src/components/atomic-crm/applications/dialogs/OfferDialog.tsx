import { OfferFormDialog } from "./OfferFormDialog";
import type { StageDialogProps } from "./types";

/**
 * Offer dialog of the stage move (flows.md §4): records the offer, then the
 * card moves. Skippable: the card can move to an offer stage without a record.
 */
export const OfferDialog = ({
  application,
  skippable,
  onConfirm,
  onSkip,
  onCancel,
}: StageDialogProps) => (
  <OfferFormDialog
    application={application}
    skippable={skippable}
    onSkip={onSkip}
    onCancel={onCancel}
    onSaved={() => onConfirm({})}
  />
);
