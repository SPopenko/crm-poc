import { useState, useEffect, useMemo } from "react";
import { Merge, CircleX, AlertTriangle, ArrowDown } from "lucide-react";
import {
  useDataProvider,
  useRecordContext,
  useGetList,
  useGetManyReference,
  required,
  Form,
  useNotify,
  useRedirect,
  useTranslate,
} from "ra-core";
import type { Identifier } from "ra-core";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ReferenceInput } from "@/components/admin/reference-input";
import { AutocompleteInput } from "@/components/admin/autocomplete-input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { sharesIdentifier } from "../../../../supabase/functions/_shared/samePerson";
import type { Candidate } from "../types";
import { useCanDeleteCandidate } from "./useCanDeleteCandidate";
import { candidateOptionText } from "../misc/CandidateOption";
import { fetchDuplicateCandidates } from "./duplicates/fetchDuplicateCandidates";

export const CandidateMergeButton = () => {
  const translate = useTranslate();
  const [mergeDialogOpen, setMergeDialogOpen] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        className="h-6 cursor-pointer"
        size="sm"
        onClick={() => setMergeDialogOpen(true)}
      >
        <Merge className="w-4 h-4" />
        {translate("resources.candidates.merge.action", {
          _: "Merge with a duplicate",
        })}
      </Button>
      <CandidateMergeDialog
        open={mergeDialogOpen}
        onClose={() => setMergeDialogOpen(false)}
      />
    </>
  );
};

interface CandidateMergeDialogProps {
  open: boolean;
  onClose: () => void;
}

const CandidateMergeDialog = ({ open, onClose }: CandidateMergeDialogProps) => {
  const loserCandidate = useRecordContext<Candidate>();
  const notify = useNotify();
  const redirect = useRedirect();
  const translate = useTranslate();
  const dataProvider = useDataProvider();
  // Recruiters merge records of the same person; administrators any two
  const canMergeAny = useCanDeleteCandidate();
  const [winnerId, setWinnerId] = useState<Identifier | null>(null);
  const [suggestedWinnerId, setSuggestedWinnerId] = useState<Identifier | null>(
    null,
  );
  const [isMerging, setIsMerging] = useState(false);
  const { mutateAsync } = useMutation({
    mutationKey: [
      "candidates",
      "merge",
      { loserId: loserCandidate?.id, winnerId },
    ],
    mutationFn: async () => {
      return dataProvider.mergeCandidates(loserCandidate?.id, winnerId);
    },
  });

  // Records that share a document number, phone or email with this one
  const { data: allCandidates } = useQuery({
    queryKey: ["candidates", "duplicateCandidates", loserCandidate?.id],
    queryFn: () => fetchDuplicateCandidates(dataProvider),
    enabled: open && !!loserCandidate,
    staleTime: 0,
  });
  const matchingCandidates = useMemo(
    () =>
      loserCandidate && allCandidates
        ? allCandidates.filter(
            (candidate) =>
              candidate.id !== loserCandidate.id &&
              sharesIdentifier(loserCandidate, candidate),
          )
        : [],
    [loserCandidate, allCandidates],
  );
  const isMergeBlocked =
    !canMergeAny &&
    !!winnerId &&
    !matchingCandidates.some((candidate) => candidate.id === winnerId);

  // Get counts of items to be merged
  const canFetchCounts = open && !!loserCandidate && !!winnerId;
  const { total: tasksCount } = useGetManyReference(
    "tasks",
    {
      target: "candidate_id",
      id: loserCandidate?.id,
      pagination: { page: 1, perPage: 1 },
    },
    { enabled: canFetchCounts },
  );

  const { total: notesCount } = useGetManyReference(
    "candidate_notes",
    {
      target: "candidate_id",
      id: loserCandidate?.id,
      pagination: { page: 1, perPage: 1 },
    },
    { enabled: canFetchCounts },
  );

  const { data: loserApplications } = useGetList(
    "applications",
    {
      filter: { candidate_id: loserCandidate?.id },
      pagination: { page: 1, perPage: 1000 },
    },
    { enabled: canFetchCounts },
  );
  const { data: winnerApplications } = useGetList(
    "applications",
    {
      filter: { candidate_id: winnerId },
      pagination: { page: 1, perPage: 1000 },
    },
    { enabled: canFetchCounts },
  );
  // a person keeps one application per vacancy: the winner's one stays
  const applicationsCount =
    loserApplications && winnerApplications
      ? loserApplications.filter(
          (application) =>
            !winnerApplications.some(
              (kept) => kept.vacancy_id === application.vacancy_id,
            ),
        ).length
      : null;

  useEffect(() => {
    if (matchingCandidates.length > 0) {
      const suggestedWinnerId = matchingCandidates[0].id;
      setSuggestedWinnerId(suggestedWinnerId);
      setWinnerId(suggestedWinnerId);
    }
  }, [matchingCandidates]);

  const handleMerge = async () => {
    if (!winnerId || !loserCandidate) {
      notify("resources.candidates.merge.select_target", {
        type: "warning",
        messageArgs: {
          _: "Please select a candidate to merge with",
        },
      });
      return;
    }

    try {
      setIsMerging(true);
      await mutateAsync();
      setIsMerging(false);
      notify("resources.candidates.merge.success", {
        type: "success",
        messageArgs: {
          _: "Candidates merged successfully",
        },
      });
      redirect(`/candidates/${winnerId}/show`);
      onClose();
    } catch (error) {
      setIsMerging(false);
      notify("resources.candidates.merge.error", {
        type: "error",
        messageArgs: {
          _: "Failed to merge candidates",
        },
      });
      console.error("Merge failed:", error);
    }
  };

  if (!loserCandidate) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="md:min-w-lg max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {translate("resources.candidates.merge.title", {
              _: "Merge duplicate",
            })}
          </DialogTitle>
          <DialogDescription>
            {translate("resources.candidates.merge.description", {
              _: "Merge this record into a duplicate of the same person.",
            })}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="p-4 bg-primary/5 rounded-lg border border-primary/20">
            <p className="font-medium text-sm">
              {translate("resources.candidates.merge.current_candidate", {
                _: "This record (will be deleted)",
              })}
            </p>
            <div className="font-medium text-sm mt-4">
              {candidateOptionText}
            </div>

            <div className="flex justify-center my-4">
              <ArrowDown className="h-5 w-5 text-muted-foreground" />
            </div>

            <p className="font-medium text-sm mb-2">
              {translate("resources.candidates.merge.target_candidate", {
                _: "Record to keep",
              })}
            </p>
            <Form>
              <ReferenceInput
                source="winner_id"
                reference="candidates"
                filter={{ "id@neq": loserCandidate.id }}
              >
                <AutocompleteInput
                  label=""
                  optionText={candidateOptionText}
                  validate={required()}
                  onChange={setWinnerId}
                  defaultValue={suggestedWinnerId}
                  helperText={false}
                />
              </ReferenceInput>
            </Form>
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

          {winnerId && !isMergeBlocked && (
            <>
              <div className="space-y-2">
                <p className="font-medium text-sm">
                  {translate("resources.candidates.merge.what_will_be_merged", {
                    _: "What will be merged:",
                  })}
                </p>
                <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                  {notesCount != null && notesCount > 0 && (
                    <li>
                      •{" "}
                      {translate(
                        "resources.candidates.merge.notes_reassigned",
                        {
                          smart_count: notesCount,
                        },
                      )}
                    </li>
                  )}
                  {tasksCount != null && tasksCount > 0 && (
                    <li>
                      •{" "}
                      {translate(
                        "resources.candidates.merge.tasks_reassigned",
                        {
                          smart_count: tasksCount,
                        },
                      )}
                    </li>
                  )}
                  {applicationsCount != null && applicationsCount > 0 && (
                    <li>
                      •{" "}
                      {translate(
                        "resources.candidates.merge.applications_moved",
                        {
                          smart_count: applicationsCount,
                        },
                      )}
                    </li>
                  )}
                  {loserCandidate.phone_jsonb?.length > 0 && (
                    <li>
                      •{" "}
                      {translate("resources.candidates.merge.phones_added", {
                        smart_count: loserCandidate.phone_jsonb.length,
                      })}
                    </li>
                  )}
                  {loserCandidate.candidate_code && (
                    <li>
                      {translate("resources.candidates.merge.alias_kept", {
                        code: loserCandidate.candidate_code,
                        _: `• ID ${loserCandidate.candidate_code} stays as an alias: searching it opens the kept record`,
                      })}
                    </li>
                  )}
                  {!notesCount &&
                    !tasksCount &&
                    !applicationsCount &&
                    !loserCandidate.phone_jsonb?.length && (
                      <li className="text-muted-foreground/60">
                        {translate(
                          "resources.candidates.merge.no_additional_data",
                          {
                            _: "No additional data to merge",
                          },
                        )}
                      </li>
                    )}
                </ul>
              </div>
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>
                  {translate("resources.candidates.merge.warning_title", {
                    _: "This cannot be undone",
                  })}
                </AlertTitle>
                <AlertDescription>
                  {translate("resources.candidates.merge.warning_description", {
                    _: "All data moves to the record you keep. This action cannot be undone.",
                  })}
                </AlertDescription>
              </Alert>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={isMerging}>
            <CircleX />
            {translate("ra.action.cancel")}
          </Button>
          <Button
            onClick={handleMerge}
            disabled={!winnerId || isMergeBlocked || isMerging}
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
      </DialogContent>
    </Dialog>
  );
};
