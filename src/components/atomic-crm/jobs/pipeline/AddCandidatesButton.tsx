import { useState } from "react";
import { UserPlus } from "lucide-react";
import type { Identifier } from "ra-core";
import { useTranslate } from "ra-core";
import { Button } from "@/components/ui/button";

import { AddCandidatesDialog } from "../AddCandidatesDialog";

/**
 * Board toolbar action: pick candidates and add them to the job's entry
 * stage (the dialog skips those already in the job).
 */
export const AddCandidatesButton = ({ jobId }: { jobId: Identifier }) => {
  const translate = useTranslate();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" size="sm" onClick={() => setOpen(true)}>
        <UserPlus />
        {translate("crm.board.add_candidates", { _: "Add candidates" })}
      </Button>
      <AddCandidatesDialog
        jobId={jobId}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
};
