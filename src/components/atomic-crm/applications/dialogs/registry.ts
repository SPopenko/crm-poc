import type { ComponentType } from "react";

import type { StageDialog } from "../../pipelines/stageKinds";
import { InterviewDialog } from "./InterviewDialog";
import { RecommendDialog } from "./RecommendDialog";
import { RejectDialog } from "./RejectDialog";
import type { StageDialogProps } from "./types";

/**
 * The dialog component for each stage dialog of onEnterStage().
 */
export const stageDialogRegistry: Record<
  StageDialog,
  ComponentType<StageDialogProps>
> = {
  reject: RejectDialog,
  interview: InterviewDialog,
  recommend: RecommendDialog,
};
