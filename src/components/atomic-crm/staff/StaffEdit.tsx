import { useMutation } from "@tanstack/react-query";
import {
  useDataProvider,
  useEditController,
  useNotify,
  useRecordContext,
  useRedirect,
  useTranslate,
} from "ra-core";
import type { SubmitHandler } from "react-hook-form";
import { SimpleForm } from "@/components/admin/simple-form";
import { CancelButton } from "@/components/admin/cancel-button";
import { SaveButton } from "@/components/admin/form";
import { Card, CardContent } from "@/components/ui/card";

import type { CrmDataProvider } from "../providers/types";
import type { StaffMember, StaffFormData } from "../types";
import { getStaffErrorNotification } from "./staffErrorNotification";
import { StaffInputs } from "./StaffInputs";

function EditToolbar() {
  return (
    <div className="flex justify-end gap-4">
      <CancelButton />
      <SaveButton />
    </div>
  );
}

export function StaffEdit() {
  const { record } = useEditController();

  const dataProvider = useDataProvider<CrmDataProvider>();
  const notify = useNotify();
  const redirect = useRedirect();
  const translate = useTranslate();

  const { mutate } = useMutation({
    mutationKey: ["signup"],
    mutationFn: async (data: StaffFormData) => {
      if (!record) {
        throw new Error(
          translate("resources.staff.edit.record_not_found", {
            _: "Record not found",
          }),
        );
      }
      // No picture input here: sending the loaded one would undo a newer change
      const { avatar: _avatar, ...changes } = data;
      return dataProvider.staffUpdate(record.id, changes);
    },
    onSuccess: () => {
      redirect("/staff");
      notify("resources.staff.edit.success", {
        messageArgs: {
          _: "User updated successfully",
        },
      });
    },
    onError: (error) => {
      const { message, args } = getStaffErrorNotification(
        error,
        "resources.staff.edit.error",
      );
      notify(message, {
        type: "error",
        messageArgs: { ...args, _: "An error occurred. Please try again." },
      });
    },
  });

  const onSubmit: SubmitHandler<StaffFormData> = async (data) => {
    mutate(data);
  };

  return (
    <div className="max-w-lg w-full mx-auto mt-8">
      <Card>
        <CardContent>
          <SimpleForm
            toolbar={<EditToolbar />}
            onSubmit={onSubmit as SubmitHandler<any>}
            record={record}
          >
            <StaffMemberEditTitle />
            <StaffInputs />
          </SimpleForm>
        </CardContent>
      </Card>
    </div>
  );
}

const StaffMemberEditTitle = () => {
  const record = useRecordContext<StaffMember>();
  const translate = useTranslate();
  if (!record) return null;
  return (
    <h2 className="text-lg font-semibold mb-4">
      {translate("resources.staff.edit.title", {
        name: `${record.first_name} ${record.last_name}`,
      })}
    </h2>
  );
};
