import type { ReactNode } from "react";
import { useTranslate } from "ra-core";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/** Shared layout of the stage dialogs */
export const StageDialogFrame = ({
  title,
  description,
  children,
  skippable,
  onSkip,
  onCancel,
  onConfirm,
  confirmDisabled = false,
  isBusy = false,
  confirmLabel,
  skipLabel,
  cancelLabel,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
  skippable: boolean;
  onSkip: () => void;
  onCancel: () => void;
  onConfirm: () => void;
  confirmDisabled?: boolean;
  /** A save or move is running: no button, Escape or outside click acts */
  isBusy?: boolean;
  /** Defaults to "Confirm" */
  confirmLabel?: string;
  /** Defaults to "Skip" */
  skipLabel?: string;
  /** Defaults to "Cancel" */
  cancelLabel?: string;
}) => {
  const translate = useTranslate();
  return (
    <Dialog
      open
      onOpenChange={(open) => (!open && !isBusy ? onCancel() : undefined)}
    >
      <DialogContent
        className="max-h-[90vh] overflow-y-auto"
        showCloseButton={!isBusy}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? (
            <DialogDescription>{description}</DialogDescription>
          ) : null}
        </DialogHeader>
        {children}
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={onCancel}
            disabled={isBusy}
          >
            {cancelLabel ?? translate("ra.action.cancel")}
          </Button>
          {skippable ? (
            <Button
              type="button"
              variant="outline"
              onClick={onSkip}
              disabled={isBusy}
            >
              {skipLabel ?? translate("crm.stage_move.skip")}
            </Button>
          ) : null}
          <Button
            type="button"
            onClick={onConfirm}
            disabled={confirmDisabled || isBusy}
          >
            {confirmLabel ?? translate("ra.action.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
