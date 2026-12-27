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
  /** Defaults to "Confirm" */
  confirmLabel?: string;
  /** Defaults to "Skip" */
  skipLabel?: string;
  /** Defaults to "Cancel" */
  cancelLabel?: string;
}) => {
  const translate = useTranslate();
  return (
    <Dialog open onOpenChange={(open) => (!open ? onCancel() : undefined)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? (
            <DialogDescription>{description}</DialogDescription>
          ) : null}
        </DialogHeader>
        {children}
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onCancel}>
            {cancelLabel ?? translate("ra.action.cancel")}
          </Button>
          {skippable ? (
            <Button type="button" variant="outline" onClick={onSkip}>
              {skipLabel ?? translate("crm.stage_move.skip")}
            </Button>
          ) : null}
          <Button type="button" onClick={onConfirm} disabled={confirmDisabled}>
            {confirmLabel ?? translate("ra.action.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
