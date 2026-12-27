import { Card, CardContent } from "@/components/ui/card";
import {
  EditBase,
  Form,
  useDataProvider,
  useEditContext,
  type MutationMode,
} from "ra-core";

import type { Candidate } from "../types";
import { CandidateAside } from "./CandidateAside";
import { CandidateInputs } from "./CandidateFormInputs";
import { flagPossibleDuplicate } from "./duplicates/importDuplicates";
import { FormToolbar } from "../layout/FormToolbar";
import {
  cleanupCandidateForEdit,
  defaultEmailJsonb,
  defaultPhoneJsonb,
} from "./candidateModel";

export const CandidateEdit = ({
  mutationMode,
}: {
  mutationMode?: MutationMode;
}) => {
  const dataProvider = useDataProvider();
  return (
    <EditBase
      redirect="show"
      transform={(
        data: Candidate,
        { previousData }: { previousData?: Candidate } = {},
      ) =>
        flagPossibleDuplicate(
          dataProvider,
          cleanupCandidateForEdit(data),
          previousData,
        )
      }
      mutationMode={mutationMode}
    >
      <CandidateEditContent />
    </EditBase>
  );
};

const normalizeCandidateArrayFields = (record: Candidate) => ({
  ...record,
  email_jsonb:
    record.email_jsonb && record.email_jsonb.length > 0
      ? record.email_jsonb
      : defaultEmailJsonb,
  phone_jsonb:
    record.phone_jsonb && record.phone_jsonb.length > 0
      ? record.phone_jsonb
      : defaultPhoneJsonb,
});

const CandidateEditContent = () => {
  const { isPending, record } = useEditContext<Candidate>();
  if (isPending || !record) return null;
  return (
    <div className="mt-2 flex gap-8">
      <Form
        className="flex flex-1 flex-col gap-4"
        record={normalizeCandidateArrayFields(record)}
      >
        <Card>
          <CardContent>
            <CandidateInputs />
            <FormToolbar />
          </CardContent>
        </Card>
      </Form>

      <CandidateAside link="show" />
    </div>
  );
};
