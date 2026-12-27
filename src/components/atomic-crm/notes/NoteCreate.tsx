import {
  CreateBase,
  Form,
  useGetIdentity,
  useListContext,
  useNotify,
  useRecordContext,
  useResourceContext,
  useTranslate,
  useUpdate,
  type Identifier,
  type RaRecord,
} from "ra-core";
import { useFormContext } from "react-hook-form";
import { SaveButton } from "@/components/admin/form";
import { cn } from "@/lib/utils";

import { NoteInputs } from "./NoteInputs";
import { getCurrentDate } from "./utils";
import { foreignKeyMapping } from "./foreignKeyMapping";
import { DEFAULT_NOTE_TYPE } from "./noteTypes";

export const NoteCreate = ({
  reference,
  showStatus,
  className,
}: {
  reference: "candidates";
  showStatus?: boolean;
  className?: string;
}) => {
  const resource = useResourceContext();
  const record = useRecordContext();
  const { identity } = useGetIdentity();

  if (!record || !identity) return null;

  const defaultStatus = reference === "candidates" ? record.status : undefined;

  return (
    // keyed: a draft, with its picked status, belongs to one candidate
    <CreateBase key={record.id} resource={resource} redirect={false}>
      {/* without a form default, an untouched status counts as dirty. A function,
          so a refreshed record does not reset the form and drop the typed text */}
      <Form defaultValues={() => ({ status: record.status ?? "" })}>
        <div className={cn("space-y-3", className)}>
          <NoteInputs
            defaultStatus={defaultStatus}
            showStatus={showStatus}
            candidateId={record.id}
          />
          <NoteCreateButton
            defaultStatus={defaultStatus}
            record={record}
            reference={reference}
          />
        </div>
      </Form>
    </CreateBase>
  );
};

const NoteCreateButton = ({
  defaultStatus,
  reference,
  record,
}: {
  defaultStatus?: string;
  reference: "candidates";
  record: RaRecord<Identifier>;
}) => {
  const [update] = useUpdate();
  const notify = useNotify();
  const translate = useTranslate();
  const { identity } = useGetIdentity();
  // reading dirtyFields during render subscribes to it
  const {
    reset,
    formState: { dirtyFields },
  } = useFormContext();
  const { refetch } = useListContext();

  if (!record || !identity) return null;

  const resetValues: {
    date: string;
    text: null;
    attachments: null;
    type: string;
    application_id: null;
    status?: string;
  } = {
    date: getCurrentDate(),
    text: null,
    attachments: null,
    type: DEFAULT_NOTE_TYPE,
    application_id: null,
  };

  const handleSuccess = (data: any) => {
    if (reference === "candidates") {
      resetValues.status = data.status ?? defaultStatus;
    }

    reset(resetValues, { keepValues: false });
    refetch();
    update(reference, {
      id: (record && record.id) as unknown as Identifier,
      data: {
        last_seen:
          reference === "candidates" ? new Date().toISOString() : undefined,
        // the prefilled status may be stale: only send one the recruiter picked
        ...(dirtyFields.status && { status: data.status }),
      },
      previousData: record,
    });
    notify("resources.notes.added", {
      messageArgs: {
        _: "Note added",
      },
    });
  };

  return (
    <div className="flex justify-end">
      <SaveButton
        type="button"
        label={translate("resources.notes.action.add_this")}
        transform={(data) => ({
          ...data,
          [foreignKeyMapping[reference]]: record.id,
          staff_id: identity.id,
          date: new Date(data.date || getCurrentDate()).toISOString(),
        })}
        mutationOptions={{
          onSuccess: handleSuccess,
        }}
      />
    </div>
  );
};
