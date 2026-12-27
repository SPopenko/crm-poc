import { useIsMutating } from "@tanstack/react-query";
import { useState } from "react";
import { Merge } from "lucide-react";
import { useRecordContext, useTranslate } from "ra-core";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { Candidate } from "../types";
import { CandidateMergeForm } from "./CandidateMergeForm";

export const CandidateMergeButton = () => {
  const translate = useTranslate();
  const [mergeDialogOpen, setMergeDialogOpen] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        className="h-6 cursor-pointer"
        size="sm"
        onClick={() => setMergeDialogOpen(true)}
      >
        <Merge className="w-4 h-4" />
        {translate("resources.candidates.merge.action", {
          _: "Merge with a duplicate",
        })}
      </Button>
      <CandidateMergeDialog
        open={mergeDialogOpen}
        onClose={() => setMergeDialogOpen(false)}
      />
    </>
  );
};

interface CandidateMergeDialogProps {
  open: boolean;
  onClose: () => void;
}

const CandidateMergeDialog = ({ open, onClose }: CandidateMergeDialogProps) => {
  const loserCandidate = useRecordContext<Candidate>();
  const translate = useTranslate();
  // closing would unmount the form and lose its pending state: a reopened
  // dialog could then send the same merge twice
  const isMerging = useIsMutating({ mutationKey: ["candidates", "merge"] }) > 0;

  if (!loserCandidate) return null;

  return (
    <Dialog open={open} onOpenChange={() => !isMerging && onClose()}>
      <DialogContent className="md:min-w-lg max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {translate("resources.candidates.merge.title", {
              _: "Merge duplicate",
            })}
          </DialogTitle>
          <DialogDescription>
            {translate("resources.candidates.merge.description", {
              _: "Merge this record into a duplicate of the same person.",
            })}
          </DialogDescription>
        </DialogHeader>
        {/* mounted with the dialog content, so a choice never outlives it */}
        <CandidateMergeForm
          key={loserCandidate.id}
          loserCandidate={loserCandidate}
          onClose={onClose}
        />
      </DialogContent>
    </Dialog>
  );
};
