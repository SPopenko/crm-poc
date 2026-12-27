import type { Identifier } from "ra-core";
import type { Application, PipelineStage } from "../../types";

/** What a stage dialog hands back when the user confirms it */
export interface StageDialogResult {
  /** Required to enter a rejected stage */
  rejectionReason?: string;
  /** Optional activity note saved with the move */
  note?: { text: string; type?: string };
  /**
   * True when the dialog performed the move itself (the placement dialog
   * calls placeApplication, which moves the card), so useStageMove must not
   * call moveApplication again.
   */
  moved?: boolean;
  /** True when that move also closed the vacancy, which freezes its cards */
  vacancyClosed?: boolean;
}

export interface StageDialogProps {
  application: Pick<
    Application,
    "id" | "vacancy_id" | "candidate_id" | "stage_id"
  > & {
    first_name?: string | null;
    last_name?: string | null;
    vacancy_title?: string | null;
    unit_id?: Identifier | null;
  };
  toStage: PipelineStage;
  /** Whether the dialog may be skipped (offer, interview) */
  skippable: boolean;
  /** True while the confirmed or skipped move is running */
  isBusy: boolean;
  onConfirm: (result: StageDialogResult) => void;
  /** Move without the dialog's record (only when skippable) */
  onSkip: () => void;
  /** Abort the move: the board reverts the drag */
  onCancel: () => void;
}
