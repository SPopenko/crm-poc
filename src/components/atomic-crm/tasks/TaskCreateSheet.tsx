import {
  type Identifier,
  useDataProvider,
  useGetIdentity,
  useGetOne,
  useGetRecordRepresentation,
  useRedirect,
  useTranslate,
  useUpdate,
} from "ra-core";
import { CreateSheet } from "../misc/CreateSheet";
import { foreignKeyMapping } from "../notes/foreignKeyMapping";
import { TaskFormContent } from "./TaskFormContent";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

export interface TaskCreateSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  candidate_id?: Identifier;
}

export const TaskCreateSheet = ({
  open,
  onOpenChange,
  candidate_id,
}: TaskCreateSheetProps) => {
  const { identity } = useGetIdentity();
  const translate = useTranslate();
  const getCandidateRepresentation = useGetRecordRepresentation("candidates");

  const selectCandidate = candidate_id == null;
  const { data: candidate } = useGetOne(
    "candidates",
    { id: candidate_id! },
    { enabled: !selectCandidate },
  );
  const [update] = useUpdate();
  const dataProvider = useDataProvider();
  const queryClient = useQueryClient();
  const redirect = useRedirect();
  // Set once per opening: a new due_date on each render would make ra-core
  // reset the form, wiping what the user already typed.
  const [dueDate, setDueDate] = useState(() => new Date().toISOString());
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDueDate(new Date().toISOString());
  }

  if (!identity) return null;

  const handleSuccess = async (data: any) => {
    const referenceRecordId = data[foreignKeyMapping["candidates"]];
    if (!referenceRecordId) return;
    const { data: candidate } = await dataProvider.getOne("candidates", {
      id: referenceRecordId,
    });
    if (!candidate) return;
    await update("candidates", {
      id: referenceRecordId as unknown as Identifier,
      data: { last_seen: new Date().toISOString() },
      previousData: candidate,
    });
    queryClient.invalidateQueries({
      queryKey: ["candidates", "getOne"],
    });

    if (!selectCandidate) {
      redirect(`/candidates/${candidate_id}/show?tab=tasks`);
    }
    onOpenChange(false);
  };

  return (
    <CreateSheet
      resource="tasks"
      title={
        <span className="text-xl font-semibold truncate">
          {!selectCandidate
            ? translate("resources.tasks.dialog.create_for", {
                name: getCandidateRepresentation(candidate!),
              })
            : translate("resources.tasks.dialog.create")}
        </span>
      }
      redirect={false}
      record={{
        type: "none",
        candidate_id,
        due_date: dueDate,
        staff_id: identity.id,
      }}
      mutationOptions={{
        onSuccess: handleSuccess,
      }}
      open={open}
      onOpenChange={onOpenChange}
    >
      <TaskFormContent selectCandidate={selectCandidate} />
    </CreateSheet>
  );
};
