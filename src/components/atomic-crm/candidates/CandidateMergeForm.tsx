import { useEffect, useMemo, useState } from "react";
import { Merge, CircleX, AlertTriangle, ArrowDown } from "lucide-react";
import {
  useDataProvider,
  useGetOne,
  required,
  Form,
  RecordContextProvider,
  useNotify,
  useRedirect,
  useTranslate,
} from "ra-core";
import type { Identifier } from "ra-core";
import { useFormContext, useWatch } from "react-hook-form";
import { useMutation, useQuery } from "@tanstack/react-query";
import { DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ReferenceInput } from "@/components/admin/reference-input";
import { AutocompleteInput } from "@/components/admin/autocomplete-input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { sharesIdentifier } from "../../../../supabase/functions/_shared/samePerson";
import type { Candidate } from "../types";
import { useCanDeleteCandidate } from "./useCanDeleteCandidate";
import { candidateOptionText } from "../misc/CandidateOption";
import { fetchDuplicateCandidates } from "./duplicates/fetchDuplicateCandidates";
import { CandidateMergeSummary } from "./CandidateMergeSummary";

// keeps the form away from the candidate record of the page: a refetch of that
// record must not reset the picked target
const NO_RECORD = {};

interface CandidateMergeFormProps {
  loserCandidate: Candidate;
  onClose: () => void;
}

/**
 * Picker and confirmation of a merge. The `winner_id` form field is the only
 * holder of the target: what is displayed is what gets merged into.
 */
export const CandidateMergeForm = (props: CandidateMergeFormProps) => (
  <Form record={NO_RECORD} className="grid gap-6">
    <CandidateMergeFields {...props} />
  </Form>
);

const CandidateMergeFields = ({
  loserCandidate,
  onClose,
}: CandidateMergeFormProps) => {
  const notify = useNotify();
  const redirect = useRedirect();
  const translate = useTranslate();
  const dataProvider = useDataProvider();
  // Recruiters merge records of the same person; administrators any two
  const canMergeAny = useCanDeleteCandidate();
  const { getValues, setValue } = useFormContext();
  const winnerId: Identifier | undefined = useWatch({ name: "winner_id" });
  const { data: winnerCandidate } = useGetOne<Candidate>(
    "candidates",
    { id: winnerId! },
    { enabled: !!winnerId },
  );
  const { mutateAsync, isPending: isMerging } = useMutation({
    mutationKey: ["candidates", "merge", { loserId: loserCandidate.id }],
    mutationFn: async (targetId: Identifier) =>
      dataProvider.mergeCandidates(loserCandidate.id, targetId),
  });

  // Records that share a document number, phone or email with this one
  const { data: allCandidates } = useQuery({
    queryKey: ["candidates", "duplicateCandidates", loserCandidate.id],
    queryFn: () => fetchDuplicateCandidates(dataProvider),
    staleTime: 0,
  });
  const matchingCandidates = useMemo(
    () =>
      (allCandidates ?? []).filter(
        (candidate) =>
          candidate.id !== loserCandidate.id &&
          sharesIdentifier(loserCandidate, candidate),
      ),
    [loserCandidate, allCandidates],
  );
  const isMergeBlocked =
    !canMergeAny &&
    !!winnerId &&
    !matchingCandidates.some((candidate) => candidate.id === winnerId);

  // the first match is only a suggestion: it never replaces a choice
  const suggestedId = matchingCandidates[0]?.id;
  // the form resets itself once on mount, after this component's effects: a
  // cached suggestion set before that would be wiped
  const [isReady, setIsReady] = useState(false);
  useEffect(() => setIsReady(true), []);
  useEffect(() => {
    if (isReady && suggestedId != null && !getValues("winner_id")) {
      setValue("winner_id", suggestedId);
    }
  }, [isReady, suggestedId, getValues, setValue]);

  const handleMerge = async (targetId: Identifier) => {
    try {
      await mutateAsync(targetId);
      notify("resources.candidates.merge.success", {
        type: "success",
        messageArgs: {
          _: "Candidates merged successfully",
        },
      });
      redirect(`/candidates/${targetId}/show`);
      onClose();
    } catch (error) {
      notify("resources.candidates.merge.error", {
        type: "error",
        messageArgs: {
          _: "Failed to merge candidates",
        },
      });
      console.error("Merge failed:", error);
    }
  };

  return (
    <>
      <div className="space-y-4">
        <div className="p-4 bg-primary/5 rounded-lg border border-primary/20">
          <p className="font-medium text-sm">
            {translate("resources.candidates.merge.current_candidate", {
              _: "This record (will be deleted)",
            })}
          </p>
          <div className="font-medium text-sm mt-4">
            <RecordContextProvider value={loserCandidate}>
              {candidateOptionText}
            </RecordContextProvider>
          </div>

          <div className="flex justify-center my-4">
            <ArrowDown className="h-5 w-5 text-muted-foreground" />
          </div>

          <p className="font-medium text-sm mb-2">
            {translate("resources.candidates.merge.target_candidate", {
              _: "Record to keep",
            })}
          </p>
          <ReferenceInput
            source="winner_id"
            reference="candidates"
            filter={{ "id@neq": loserCandidate.id }}
          >
            <AutocompleteInput
              label=""
              optionText={candidateOptionText}
              validate={required()}
              helperText={false}
            />
          </ReferenceInput>
        </div>

        {isMergeBlocked && allCandidates && (
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              {translate("resources.candidates.merge.no_match", {
                _: "These records do not share a document number, phone or email. Only an administrator can merge them.",
              })}
            </AlertDescription>
          </Alert>
        )}

        {winnerCandidate && !isMergeBlocked && (
          <CandidateMergeSummary
            loserCandidate={loserCandidate}
            winnerCandidate={winnerCandidate}
          />
        )}
      </div>

      <DialogFooter>
        <Button variant="ghost" onClick={onClose} disabled={isMerging}>
          <CircleX />
          {translate("ra.action.cancel")}
        </Button>
        <Button
          onClick={() => handleMerge(winnerId!)}
          disabled={!winnerCandidate || isMergeBlocked || isMerging}
        >
          <Merge />
          {isMerging
            ? translate("resources.candidates.merge.merging", {
                _: "Merging...",
              })
            : translate("resources.candidates.merge.confirm", {
                _: "Merge",
              })}
        </Button>
      </DialogFooter>
    </>
  );
};
