import type { ComponentType } from "react";
import {
  Ban,
  CalendarClock,
  CircleDot,
  HandCoins,
  Send,
  Trophy,
} from "lucide-react";

import type { StageKind } from "../types";

/**
 * Stage kinds are the only thing the code knows about pipeline stages
 * (docs/design/pipelines.md). The board (E05), the application panel (E06)
 * and offers/placements (E07) all read this file, so a new kind behaviour is
 * added in one place.
 */

export const STAGE_KINDS: StageKind[] = [
  "active",
  "submitted",
  "interview",
  "offer",
  "placed",
  "rejected",
];

export interface StageKindDefinition {
  kind: StageKind;
  /** i18n key */
  label: string;
  icon: ComponentType<{ className?: string }>;
  /** Shown as a normal column, unless collapsed (rejected) */
  collapsedOnBoard: boolean;
}

export const STAGE_KIND_DEFINITIONS: Record<StageKind, StageKindDefinition> = {
  active: {
    kind: "active",
    label: "crm.stage_kinds.active",
    icon: CircleDot,
    collapsedOnBoard: false,
  },
  submitted: {
    kind: "submitted",
    label: "crm.stage_kinds.submitted",
    icon: Send,
    collapsedOnBoard: false,
  },
  interview: {
    kind: "interview",
    label: "crm.stage_kinds.interview",
    icon: CalendarClock,
    collapsedOnBoard: false,
  },
  offer: {
    kind: "offer",
    label: "crm.stage_kinds.offer",
    icon: HandCoins,
    collapsedOnBoard: false,
  },
  placed: {
    kind: "placed",
    label: "crm.stage_kinds.placed",
    icon: Trophy,
    collapsedOnBoard: false,
  },
  rejected: {
    kind: "rejected",
    label: "crm.stage_kinds.rejected",
    icon: Ban,
    collapsedOnBoard: true,
  },
};

/** The dialog to open before a card enters a stage of this kind */
export type StageDialog = "reject" | "placement" | "offer" | "interview";

export interface StageEntryBehaviour {
  /** Dialog to open, or null to move right away */
  dialog: StageDialog | null;
  /** Whether the user may move without filling the dialog ("Skip") */
  skippable: boolean;
}

/**
 * What happens when a card enters a stage of this kind (flows.md §2):
 * rejected and placed require their dialog (cancel reverts the move), offer
 * and interview offer a skippable dialog, active and submitted move directly.
 */
export const onEnterStage = (kind: StageKind): StageEntryBehaviour => {
  switch (kind) {
    case "rejected":
      return { dialog: "reject", skippable: false };
    case "placed":
      return { dialog: "placement", skippable: false };
    case "offer":
      return { dialog: "offer", skippable: true };
    case "interview":
      return { dialog: "interview", skippable: true };
    case "submitted":
    case "active":
      return { dialog: null, skippable: true };
  }
};

/** Board order: by position, with the rejected stage always last */
export const sortStagesForBoard = <
  T extends { kind: StageKind; position: number },
>(
  stages: T[],
): T[] =>
  [...stages].sort(
    (a, b) =>
      Number(a.kind === "rejected") - Number(b.kind === "rejected") ||
      a.position - b.position,
  );

/** Entry stage of a pipeline: the first stage by position that is active */
export const getEntryStage = <T extends { kind: StageKind; position: number }>(
  stages: T[],
): T | undefined =>
  [...stages]
    .sort((a, b) => a.position - b.position)
    .find((stage) => stage.kind === "active");

export interface PipelineValidationError {
  /** i18n key */
  message: string;
}

/**
 * Pipeline rules 1-2 (pipelines.md): exactly one placed and one rejected
 * stage, at least one active stage, and the first stage is active.
 */
export const validatePipelineStages = (
  stages: Array<{ kind: StageKind; position: number }>,
): PipelineValidationError[] => {
  const errors: PipelineValidationError[] = [];
  const count = (kind: StageKind) =>
    stages.filter((stage) => stage.kind === kind).length;
  if (count("placed") !== 1) {
    errors.push({ message: "crm.pipelines.validation.one_placed" });
  }
  if (count("rejected") !== 1) {
    errors.push({ message: "crm.pipelines.validation.one_rejected" });
  }
  if (count("active") < 1) {
    errors.push({ message: "crm.pipelines.validation.one_active" });
  }
  const first = [...stages].sort((a, b) => a.position - b.position)[0];
  if (first && first.kind !== "active") {
    errors.push({ message: "crm.pipelines.validation.first_active" });
  }
  return errors;
};
