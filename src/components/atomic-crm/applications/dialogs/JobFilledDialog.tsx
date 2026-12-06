import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { useApplicationTranslate } from "../useApplicationTranslate";

export type JobFilledChoice = "reject-others" | "filled-only" | "not-now";

/** Shown after a placement filled the last opening of the job (flows.md §6) */
export const JobFilledDialog = ({
  jobTitle,
  isBusy,
  onChoose,
}: {
  jobTitle: string;
  isBusy: boolean;
  onChoose: (choice: JobFilledChoice) => void;
}) => {
  const t = useApplicationTranslate();
  return (
    <Dialog
      open
      onOpenChange={(open) => (!open && !isBusy ? onChoose("not-now") : null)}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("job_filled_title")}</DialogTitle>
          <DialogDescription>
            {t("job_filled_body", { job: jobTitle })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            disabled={isBusy}
            onClick={() => onChoose("not-now")}
          >
            {t("not_now")}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isBusy}
            onClick={() => onChoose("filled-only")}
          >
            {t("mark_filled_only")}
          </Button>
          <Button
            type="button"
            disabled={isBusy}
            onClick={() => onChoose("reject-others")}
          >
            {t("mark_filled_reject_others")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
