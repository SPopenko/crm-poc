import {
  CreateBase,
  EditBase,
  Form,
  email,
  required,
  useNotify,
  useTranslate,
} from "ra-core";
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

import type { Identifier } from "ra-core";

const RESOURCE = "unit_contact_points";

interface UnitContactPointDialogProps {
  companyId: Identifier;
  /** Set to edit this contact point; unset to add a new one */
  contactPointId?: Identifier;
  onClose: () => void;
}

/** Add or edit a contact point of a unit: name, role, phone, email */
export const UnitContactPointDialog = ({
  companyId,
  contactPointId,
  onClose,
}: UnitContactPointDialogProps) => {
  const translate = useTranslate();
  const notify = useNotify();
  const isEdit = contactPointId != null;
  const title = isEdit
    ? translate("units.contact_points.edit", { _: "Edit contact point" })
    : translate("units.contact_points.add", { _: "Add contact point" });

  const mutationOptions = {
    onSuccess: () => {
      notify(
        isEdit
          ? translate("units.contact_points.updated", {
              _: "Contact point updated",
            })
          : translate("units.contact_points.added", {
              _: "Contact point added",
            }),
      );
      onClose();
    },
  };

  const form = (
    <Form
      className="flex flex-col gap-4"
      defaultValues={isEdit ? undefined : { company_id: companyId }}
    >
      <TextInput
        source="name"
        label={translate("units.contact_points.name", { _: "Name and rank" })}
        validate={required()}
        helperText={false}
      />
      <TextInput
        source="role"
        label={translate("units.contact_points.role", { _: "Role" })}
        helperText={false}
      />
      <TextInput
        source="phone"
        label={translate("units.contact_points.phone", { _: "Phone" })}
        helperText={false}
      />
      <TextInput
        source="email"
        type="email"
        label={translate("units.contact_points.email", { _: "Email" })}
        validate={email()}
        helperText={false}
      />
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          {translate("ra.action.cancel")}
        </Button>
        <SaveButton
          label={translate("units.contact_points.save", {
            _: "Save contact point",
          })}
        />
      </DialogFooter>
    </Form>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {isEdit ? (
          <EditBase
            resource={RESOURCE}
            id={contactPointId}
            redirect={false}
            mutationMode="pessimistic"
            mutationOptions={mutationOptions}
          >
            {form}
          </EditBase>
        ) : (
          <CreateBase
            resource={RESOURCE}
            redirect={false}
            mutationOptions={mutationOptions}
          >
            {form}
          </CreateBase>
        )}
      </DialogContent>
    </Dialog>
  );
};
