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
import { foreignKeyMapping } from "./foreignKeyMapping";
import { NoteInputsMobile } from "./NoteInputsMobile";
import { getCurrentDate } from "./utils";

export interface NoteCreateSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  candidate_id?: Identifier;
}

export const NoteCreateSheet = ({
  open,
  onOpenChange,
  candidate_id,
}: NoteCreateSheetProps) => {
  const { identity } = useGetIdentity();

  const selectCandidate = candidate_id == null;
  const { data: candidate } = useGetOne(
    "candidates",
    { id: candidate_id! },
    { enabled: !selectCandidate },
  );
  const [update] = useUpdate();
  const dataProvider = useDataProvider();
  const redirect = useRedirect();
  const translate = useTranslate();
  const getCandidateRepresentation = useGetRecordRepresentation("candidates");
  const defaultStatus = selectCandidate ? undefined : candidate?.status;

  if (!identity) return null;

  const handleSuccess = async (data: any) => {
    const referenceRecordId = data[foreignKeyMapping["candidates"]];
    if (!referenceRecordId) return;
    const { data: candidate } = await dataProvider.getOne("candidates", {
      id: referenceRecordId,
    });
    if (!candidate) return;
    update("candidates", {
      id: referenceRecordId as unknown as Identifier,
      // the sheet has no status input, so the candidate's status is not sent
      data: { last_seen: new Date().toISOString() },
      previousData: candidate,
    });
    redirect(`/candidates/${referenceRecordId}/notes/${data.id}`);
    onOpenChange(false);
  };

  return (
    <CreateSheet
      resource="candidate_notes"
      title={
        <span className="text-xl font-semibold truncate">
          {!selectCandidate
            ? translate("resources.notes.sheet.create_for", {
                name: getCandidateRepresentation(candidate!),
              })
            : translate("resources.notes.sheet.create")}
        </span>
      }
      redirect={false}
      defaultValues={{ staff_id: identity?.id }}
      transform={(data: any) => ({
        ...data,
        [foreignKeyMapping["candidates"]]:
          candidate_id ?? data[foreignKeyMapping["candidates"]],
        staff_id: identity.id,
        date: new Date(data.date || getCurrentDate()).toISOString(),
        status: defaultStatus,
      })}
      mutationOptions={{ onSuccess: handleSuccess }}
      open={open}
      onOpenChange={onOpenChange}
    >
      <NoteInputsMobile selectCandidate={selectCandidate} />
    </CreateSheet>
  );
};
