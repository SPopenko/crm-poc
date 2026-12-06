import { useTranslate } from "ra-core";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { DraftStage } from "./pipelineEditing";

export interface MoveApplicationsDialogProps {
  stage: DraftStage;
  count: number;
  /** Stages the applications may move to */
  targets: DraftStage[];
  onCancel: () => void;
  onConfirm: (targetKey: string) => void;
}

/** "N applications are in <stage>. Move them to:" before deleting a stage */
export const MoveApplicationsDialog = ({
  stage,
  count,
  targets,
  onCancel,
  onConfirm,
}: MoveApplicationsDialogProps) => {
  const translate = useTranslate();
  const [targetKey, setTargetKey] = useState(targets[0]?.key ?? "");
  return (
    <Dialog open onOpenChange={(open) => (!open ? onCancel() : undefined)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {translate("crm.pipelines.move.title", { name: stage.name })}
          </DialogTitle>
          <DialogDescription>
            {translate("crm.pipelines.move.description", {
              smart_count: count,
              name: stage.name,
            })}
          </DialogDescription>
        </DialogHeader>
        <select
          aria-label={translate("crm.pipelines.move.target")}
          className="rounded-md border bg-background px-2 py-1 text-sm"
          value={targetKey}
          onChange={(event) => setTargetKey(event.target.value)}
        >
          {targets.map((target) => (
            <option key={target.key} value={target.key}>
              {target.name}
            </option>
          ))}
        </select>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onCancel}>
            {translate("ra.action.cancel")}
          </Button>
          <Button
            type="button"
            disabled={!targetKey}
            onClick={() => onConfirm(targetKey)}
          >
            {translate("crm.pipelines.move.confirm", { smart_count: count })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
