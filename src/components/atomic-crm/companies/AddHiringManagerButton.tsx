import { useState } from "react";
import {
  CreateBase,
  Form,
  email,
  required,
  useGetIdentity,
  useNotify,
  useRecordContext,
  useTranslate,
} from "ra-core";
import { UserPlus } from "lucide-react";
import { SaveButton } from "@/components/admin/form";
import { TextInput } from "@/components/admin/text-input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { Company } from "../types";
import {
  buildHiringManager,
  type HiringManagerFormValues,
} from "./hiringManagerModel";

/** "Add hiring manager": a short contact form creating a client_contact of this client */
export const AddHiringManagerButton = () => {
  const translate = useTranslate();
  const notify = useNotify();
  const company = useRecordContext<Company>();
  const { identity } = useGetIdentity();
  const [open, setOpen] = useState(false);
  if (!company) return null;

  const title = translate("resources.companies.action.add_hiring_manager", {
    _: "Add hiring manager",
  });

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
      >
        <UserPlus className="h-4 w-4" />
        {title}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          {open ? (
            <CreateBase
              resource="contacts"
              redirect={false}
              transform={(values: HiringManagerFormValues) =>
                buildHiringManager(values, company.id, identity?.id)
              }
              mutationOptions={{
                onSuccess: () => {
                  notify(
                    translate("resources.companies.hiring_manager_added", {
                      _: "Hiring manager added",
                    }),
                  );
                  setOpen(false);
                },
              }}
            >
              <Form className="flex flex-col gap-4">
                <div className="grid grid-cols-2 gap-4">
                  <TextInput
                    source="first_name"
                    label="resources.contacts.fields.first_name"
                    validate={required()}
                    helperText={false}
                  />
                  <TextInput
                    source="last_name"
                    label="resources.contacts.fields.last_name"
                    validate={required()}
                    helperText={false}
                  />
                </div>
                <TextInput
                  source="title"
                  label="resources.contacts.fields.title"
                  helperText={false}
                />
                <TextInput
                  source="email"
                  label={translate("resources.companies.fields.email", {
                    _: "Email",
                  })}
                  type="email"
                  validate={email()}
                  helperText={false}
                />
                <TextInput
                  source="phone"
                  label={translate("resources.companies.fields.phone", {
                    _: "Phone",
                  })}
                  helperText={false}
                />
                <DialogFooter>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setOpen(false)}
                  >
                    {translate("ra.action.cancel")}
                  </Button>
                  <SaveButton label={title} />
                </DialogFooter>
              </Form>
            </CreateBase>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
};
