import type { ComponentType } from "react";

import type { StageDialog } from "../../pipelines/stageKinds";
import { InterviewDialog } from "./InterviewDialog";
import { OfferDialog } from "./OfferDialog";
import { PlacementDialog } from "./PlacementDialog";
import { RecommendDialog } from "./RecommendDialog";
import { RejectDialog } from "./RejectDialog";
import type { StageDialogProps } from "./types";

/**
 * The dialog component for each stage dialog of onEnterStage(). Feature epics
 * swap their entry when the real dialog lands: E06 reject + interview, E07
 * offer + placement.
 */
export const stageDialogRegistry: Record<
  StageDialog,
  ComponentType<StageDialogProps>
> = {
  reject: RejectDialog,
  interview: InterviewDialog,
  offer: OfferDialog,
  placement: PlacementDialog,
  recommend: RecommendDialog,
};
