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

/** Shared layout of the placeholder stage dialogs */
export const StageDialogFrame = ({
  title,
  description,
  children,
  skippable,
  onSkip,
  onCancel,
  onConfirm,
  confirmDisabled = false,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
  skippable: boolean;
  onSkip: () => void;
  onCancel: () => void;
  onConfirm: () => void;
  confirmDisabled?: boolean;
}) => {
  const translate = useTranslate();
  return (
    <Dialog open onOpenChange={(open) => (!open ? onCancel() : undefined)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? (
            <DialogDescription>{description}</DialogDescription>
          ) : null}
        </DialogHeader>
        {children}
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onCancel}>
            {translate("ra.action.cancel")}
          </Button>
          {skippable ? (
            <Button type="button" variant="outline" onClick={onSkip}>
              {translate("crm.stage_move.skip")}
            </Button>
          ) : null}
          <Button type="button" onClick={onConfirm} disabled={confirmDisabled}>
            {translate("ra.action.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
