import { useGetIdentity, useTranslate } from "ra-core";
import { CreateSheet } from "../misc/CreateSheet";
import { CandidateInputs } from "./CandidateFormInputs";
import {
  cleanupCandidateForCreate,
  defaultEmailJsonb,
  defaultPhoneJsonb,
} from "./candidateModel";

export interface CandidateCreateSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const CandidateCreateSheet = ({
  open,
  onOpenChange,
}: CandidateCreateSheetProps) => {
  const { identity } = useGetIdentity();
  const translate = useTranslate();
  return (
    <CreateSheet
      resource="candidates"
      title={translate("resources.candidates.action.new")}
      defaultValues={{
        staff_id: identity?.id,
        email_jsonb: defaultEmailJsonb,
        phone_jsonb: defaultPhoneJsonb,
      }}
      transform={cleanupCandidateForCreate}
      open={open}
      onOpenChange={onOpenChange}
    >
      <CandidateInputs />
    </CreateSheet>
  );
};
