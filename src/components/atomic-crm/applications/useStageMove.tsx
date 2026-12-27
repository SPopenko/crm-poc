import { createElement, useCallback, useState, type ReactNode } from "react";
import { useDataProvider, useNotify } from "ra-core";

import { onEnterStage } from "../pipelines/stageKinds";
import type { CrmDataProvider } from "../providers/types";
import type { PipelineStage } from "../types";
import { stageDialogRegistry } from "./dialogs/registry";
import type { StageDialogProps, StageDialogResult } from "./dialogs/types";
import { useRefreshRecruiting } from "./useRefreshRecruiting";

export interface StageMoveRequest {
  application: StageDialogProps["application"];
  toStage: PipelineStage;
  /** Position in the target column */
  index?: number;
}

/** False when the move was cancelled or failed */
export type StageMoveOutcome = false | { vacancyClosed: boolean };

interface PendingMove extends StageMoveRequest {
  resolve: (outcome: StageMoveOutcome) => void;
}

/**
 * Moves an application to a stage the way every screen must (flows.md §2):
 * opens the dialog that onEnterStage(kind) asks for, then calls
 * moveApplication. Render `dialog` somewhere in the component;
 * `requestMove` resolves once moved, saying whether the dialog closed the
 * vacancy, or false when the user cancelled (the caller then reverts its
 * optimistic update, e.g. the dragged card).
 *
 * @example
 * const { requestMove, dialog } = useStageMove();
 * const onDrop = async () => { if (!(await requestMove({ application, toStage }))) revert(); };
 * return <>{board}{dialog}</>;
 */
export const useStageMove = (): {
  requestMove: (request: StageMoveRequest) => Promise<StageMoveOutcome>;
  dialog: ReactNode;
  isMoving: boolean;
} => {
  const dataProvider = useDataProvider<CrmDataProvider>();
  const notify = useNotify();
  const refresh = useRefreshRecruiting();
  const [pending, setPending] = useState<PendingMove | null>(null);
  const [isMoving, setIsMoving] = useState(false);

  const performMove = useCallback(
    async (
      request: StageMoveRequest,
      result: StageDialogResult,
    ): Promise<StageMoveOutcome> => {
      if (result.moved) {
        refresh();
        return { vacancyClosed: result.vacancyClosed ?? false };
      }
      setIsMoving(true);
      try {
        await dataProvider.moveApplication({
          applicationId: request.application.id,
          toStageId: request.toStage.id,
          index: request.index,
          rejectionReason: result.rejectionReason,
          note: result.note,
        });
        refresh();
        return { vacancyClosed: false };
      } catch (error: unknown) {
        notify(
          error instanceof Error ? error.message : "ra.notification.http_error",
          { type: "error" },
        );
        return false;
      } finally {
        setIsMoving(false);
      }
    },
    [dataProvider, notify, refresh],
  );

  const requestMove = useCallback(
    (request: StageMoveRequest) => {
      const { dialog } = onEnterStage(request.toStage.kind);
      if (!dialog) {
        return performMove(request, {});
      }
      return new Promise<StageMoveOutcome>((resolve) =>
        setPending({ ...request, resolve }),
      );
    },
    [performMove],
  );

  let dialog: ReactNode = null;
  if (pending) {
    const behaviour = onEnterStage(pending.toStage.kind);
    const close = (outcome: StageMoveOutcome) => {
      setPending(null);
      pending.resolve(outcome);
    };
    if (behaviour.dialog) {
      dialog = createElement(stageDialogRegistry[behaviour.dialog], {
        application: pending.application,
        toStage: pending.toStage,
        skippable: behaviour.skippable,
        onConfirm: async (result: StageDialogResult) =>
          close(await performMove(pending, result)),
        onSkip: async () => close(await performMove(pending, {})),
        onCancel: () => close(false),
      });
    }
  }

  return { requestMove, dialog, isMoving };
};
