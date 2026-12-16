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

import type { Contact } from "../types";
import { ContactInputs } from "./ContactInputs";
import { DuplicateCandidatesWarning } from "./duplicates/DuplicateCandidatesWarning";
import { FormToolbar } from "../layout/FormToolbar";
import {
  cleanupContactForCreate,
  defaultEmailJsonb,
  defaultPhoneJsonb,
} from "./contactModel";

export const ContactCreate = ({
  mutationMode,
}: {
  mutationMode?: MutationMode;
}) => {
  const { identity } = useGetIdentity();
  const notify = useNotify();
  const redirect = useRedirect();
  const translate = useTranslate();

  // The candidate ID is issued on save: show it, then open the record
  const handleSuccess = (contact: Contact) => {
    notify(
      contact.candidate_code
        ? translate("crm.candidates.created", {
            code: contact.candidate_code,
            _: `Candidate created: ${contact.candidate_code}`,
          })
        : "ra.notification.created",
      { type: "success", messageArgs: { smart_count: 1 } },
    );
    redirect("show", "contacts", contact.id);
  };

  return (
    <CreateBase
      mutationOptions={{ onSuccess: handleSuccess }}
      transform={cleanupContactForCreate}
      mutationMode={mutationMode}
    >
      <div className="mt-2 flex lg:mr-72">
        <div className="flex-1">
          <Form
            defaultValues={{
              contact_type: "candidate",
              sales_id: identity?.id,
              consent_source: "Entered by a recruiter",
              email_jsonb: defaultEmailJsonb,
              phone_jsonb: defaultPhoneJsonb,
            }}
          >
            <Card>
              <CardContent>
                <DuplicateCandidatesWarning />
                <ContactInputs />
                <FormToolbar />
              </CardContent>
            </Card>
          </Form>
        </div>
      </div>
    </CreateBase>
  );
};
