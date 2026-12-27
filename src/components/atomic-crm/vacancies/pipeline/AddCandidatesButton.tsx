import { useState } from "react";
import { UserPlus } from "lucide-react";
import type { Identifier } from "ra-core";
import { useTranslate } from "ra-core";
import { Button } from "@/components/ui/button";

import { AddCandidatesDialog } from "../AddCandidatesDialog";

/**
 * Board toolbar action: pick candidates and add them to the vacancy's entry
 * stage (the dialog skips those already in the vacancy).
 */
export const AddCandidatesButton = ({
  vacancyId,
}: {
  vacancyId: Identifier;
}) => {
  const translate = useTranslate();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" size="sm" onClick={() => setOpen(true)}>
        <UserPlus />
        {translate("crm.board.add_candidates", { _: "Add candidates" })}
      </Button>
      <AddCandidatesDialog
        vacancyId={vacancyId}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
};
