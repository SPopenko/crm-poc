import type { Identifier } from "ra-core";
import { useTranslate, useDeleteController, useRecordContext } from "ra-core";
import { EllipsisVertical, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { EditSheet } from "../misc/EditSheet";
import { CandidateInputs } from "./CandidateFormInputs";
import {
  cleanupCandidateForEdit,
  defaultEmailJsonb,
  defaultPhoneJsonb,
} from "./candidateModel";
import { useCanDeleteCandidate } from "./useCanDeleteCandidate";

export interface CandidateEditSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  candidateId: Identifier;
}

export const CandidateEditSheet = ({
  open,
  onOpenChange,
  candidateId,
}: CandidateEditSheetProps) => {
  return (
    <EditSheet
      resource="candidates"
      id={candidateId}
      open={open}
      onOpenChange={onOpenChange}
      transform={cleanupCandidateForEdit}
      defaultValues={{
        email_jsonb: defaultEmailJsonb,
        phone_jsonb: defaultPhoneJsonb,
      }}
      headerActions={<CandidateEditMenuButton onOpenChange={onOpenChange} />}
    >
      <CandidateInputs />
    </EditSheet>
  );
};

const CandidateEditMenuButton = ({
  onOpenChange,
}: {
  onOpenChange: (open: boolean) => void;
}) => {
  const translate = useTranslate();
  const record = useRecordContext();
  const canDelete = useCanDeleteCandidate();
  const { handleDelete } = useDeleteController({
    record,
    resource: "candidates",
    redirect: "list",
    mutationMode: "undoable",
  });

  const onDelete = () => {
    onOpenChange(false);
    handleDelete();
  };

  // Deletion is the only entry of this menu
  if (!canDelete) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" className="rounded-full" />}
      >
        <EllipsisVertical className="size-5" />
        <span className="sr-only">
          {translate("ra.action.open_menu", { _: "More" })}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          variant="destructive"
          className="h-12 md:h-8 px-4 md:px-2 text-base md:text-sm"
          onClick={onDelete}
        >
          <Trash2 />
          {translate("ra.action.delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
