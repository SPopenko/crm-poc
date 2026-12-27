import {
  CreateBase,
  Form,
  useGetIdentity,
  useNotify,
  useRedirect,
  useTranslate,
  type MutationMode,
} from "ra-core";
import { Card, CardContent } from "@/components/ui/card";

import type { Candidate } from "../types";
import { CandidateInputs } from "./CandidateFormInputs";
import { FormToolbar } from "../layout/FormToolbar";
import {
  cleanupCandidateForCreate,
  defaultEmailJsonb,
  defaultPhoneJsonb,
} from "./candidateModel";

export const CandidateCreate = ({
  mutationMode,
}: {
  mutationMode?: MutationMode;
}) => {
  const { identity } = useGetIdentity();
  const notify = useNotify();
  const redirect = useRedirect();
  const translate = useTranslate();

  // The candidate ID is issued on save: show it, then open the record
  const handleSuccess = (candidate: Candidate) => {
    notify(
      candidate.candidate_code
        ? translate("crm.candidates.created", {
            code: candidate.candidate_code,
            _: `Candidate created: ${candidate.candidate_code}`,
          })
        : "ra.notification.created",
      { type: "success", messageArgs: { smart_count: 1 } },
    );
    redirect("show", "candidates", candidate.id);
  };

  return (
    <CreateBase
      mutationOptions={{ onSuccess: handleSuccess }}
      transform={cleanupCandidateForCreate}
      mutationMode={mutationMode}
    >
      <div className="mt-2 flex lg:mr-72">
        <div className="flex-1">
          <Form
            defaultValues={{
              staff_id: identity?.id,
              consent_source: "Entered by a recruiter",
              email_jsonb: defaultEmailJsonb,
              phone_jsonb: defaultPhoneJsonb,
            }}
          >
            <Card>
              <CardContent>
                <CandidateInputs />
                <FormToolbar />
              </CardContent>
            </Card>
          </Form>
        </div>
      </div>
    </CreateBase>
  );
};
