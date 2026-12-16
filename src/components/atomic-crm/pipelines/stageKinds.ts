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
  "in_progress",
  "interview",
  "recommended",
  "declined",
  "active",
  "submitted",
  "offer",
  "placed",
  "rejected",
];

/**
 * v1.1 kinds are in_progress, interview, recommended and declined. The v1
 * kinds below stay valid until story #86 removes them, so compare kinds with
 * these helpers and never with a literal.
 */
export const isInProgressKind = (kind: StageKind | undefined): boolean =>
  kind === "in_progress" || kind === "active" || kind === "submitted";
export const isRecommendedKind = (kind: StageKind | undefined): boolean =>
  kind === "recommended" || kind === "placed";
export const isDeclinedKind = (kind: StageKind | undefined): boolean =>
  kind === "declined" || kind === "rejected";
/** A candidate left the funnel: recommended or declined */
export const isClosedKind = (kind: StageKind | undefined): boolean =>
  isRecommendedKind(kind) || isDeclinedKind(kind);

/**
 * Applied (the first stage), Recommended and Declined cannot be renamed away
 * or removed in Settings (D10); the other stages are free.
 */
export const isFixedStage = (
  stage: { kind: StageKind; position: number },
  stages: Array<{ kind: StageKind; position: number }>,
): boolean =>
  isRecommendedKind(stage.kind) ||
  isDeclinedKind(stage.kind) ||
  stage.position === Math.min(...stages.map((other) => other.position));

export interface StageKindDefinition {
  kind: StageKind;
  /** i18n key */
  label: string;
  icon: ComponentType<{ className?: string }>;
  /** Shown as a normal column, unless collapsed (rejected) */
  collapsedOnBoard: boolean;
}

export const STAGE_KIND_DEFINITIONS: Record<StageKind, StageKindDefinition> = {
  in_progress: {
    kind: "in_progress",
    label: "crm.stage_kinds.in_progress",
    icon: CircleDot,
    collapsedOnBoard: false,
  },
  recommended: {
    kind: "recommended",
    label: "crm.stage_kinds.recommended",
    icon: Trophy,
    collapsedOnBoard: false,
  },
  declined: {
    kind: "declined",
    label: "crm.stage_kinds.declined",
    icon: Ban,
    collapsedOnBoard: true,
  },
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
    case "declined":
    case "rejected":
      return { dialog: "reject", skippable: false };
    case "recommended":
      // The Recommend dialog and the letter arrive with story #69
      return { dialog: null, skippable: true };
    case "placed":
      return { dialog: "placement", skippable: false };
    case "offer":
      return { dialog: "offer", skippable: true };
    case "interview":
      return { dialog: "interview", skippable: true };
    case "submitted":
    case "in_progress":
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
      Number(isDeclinedKind(a.kind)) - Number(isDeclinedKind(b.kind)) ||
      a.position - b.position,
  );

/** Entry stage of a pipeline: the first stage by position that is active */
export const getEntryStage = <T extends { kind: StageKind; position: number }>(
  stages: T[],
): T | undefined =>
  [...stages]
    .sort((a, b) => a.position - b.position)
    .find((stage) => isInProgressKind(stage.kind));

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
  if (count("placed") + count("recommended") !== 1) {
    errors.push({ message: "crm.pipelines.validation.one_placed" });
  }
  if (count("rejected") + count("declined") !== 1) {
    errors.push({ message: "crm.pipelines.validation.one_rejected" });
  }
  if (stages.filter((stage) => isInProgressKind(stage.kind)).length < 1) {
    errors.push({ message: "crm.pipelines.validation.one_active" });
  }
  const first = [...stages].sort((a, b) => a.position - b.position)[0];
  if (first && !isInProgressKind(first.kind)) {
    errors.push({ message: "crm.pipelines.validation.first_active" });
  }
  return errors;
};
