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
import type { Contact } from "../types";
import { useCanDeleteCandidate } from "./useCanDeleteCandidate";
import { contactOptionText } from "../misc/ContactOption";
import { fetchDuplicateCandidates } from "./duplicates/fetchDuplicateCandidates";

export const ContactMergeButton = () => {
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
        {translate("resources.contacts.merge.action", {
          _: "Merge with a duplicate",
        })}
      </Button>
      <ContactMergeDialog
        open={mergeDialogOpen}
        onClose={() => setMergeDialogOpen(false)}
      />
    </>
  );
};

interface ContactMergeDialogProps {
  open: boolean;
  onClose: () => void;
}

const ContactMergeDialog = ({ open, onClose }: ContactMergeDialogProps) => {
  const loserContact = useRecordContext<Contact>();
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
    mutationKey: ["contacts", "merge", { loserId: loserContact?.id, winnerId }],
    mutationFn: async () => {
      return dataProvider.mergeContacts(loserContact?.id, winnerId);
    },
  });

  // Records that share a document number, phone or email with this one
  const { data: allContacts } = useQuery({
    queryKey: ["contacts", "duplicateCandidates", loserContact?.id],
    queryFn: () => fetchDuplicateCandidates(dataProvider),
    enabled: open && !!loserContact,
    staleTime: 0,
  });
  const matchingContacts = useMemo(
    () =>
      loserContact && allContacts
        ? allContacts.filter(
            (contact) =>
              contact.id !== loserContact.id &&
              sharesIdentifier(loserContact, contact),
          )
        : [],
    [loserContact, allContacts],
  );
  const isMergeBlocked =
    !canMergeAny &&
    !!winnerId &&
    !matchingContacts.some((contact) => contact.id === winnerId);

  // Get counts of items to be merged
  const canFetchCounts = open && !!loserContact && !!winnerId;
  const { total: tasksCount } = useGetManyReference(
    "tasks",
    {
      target: "contact_id",
      id: loserContact?.id,
      pagination: { page: 1, perPage: 1 },
    },
    { enabled: canFetchCounts },
  );

  const { total: notesCount } = useGetManyReference(
    "contact_notes",
    {
      target: "contact_id",
      id: loserContact?.id,
      pagination: { page: 1, perPage: 1 },
    },
    { enabled: canFetchCounts },
  );

  const { data: loserApplications } = useGetList(
    "applications",
    {
      filter: { contact_id: loserContact?.id },
      pagination: { page: 1, perPage: 1000 },
    },
    { enabled: canFetchCounts },
  );
  const { data: winnerApplications } = useGetList(
    "applications",
    {
      filter: { contact_id: winnerId },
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
              (kept) => kept.job_id === application.job_id,
            ),
        ).length
      : null;

  useEffect(() => {
    if (matchingContacts.length > 0) {
      const suggestedWinnerId = matchingContacts[0].id;
      setSuggestedWinnerId(suggestedWinnerId);
      setWinnerId(suggestedWinnerId);
    }
  }, [matchingContacts]);

  const handleMerge = async () => {
    if (!winnerId || !loserContact) {
      notify("resources.contacts.merge.select_target", {
        type: "warning",
        messageArgs: {
          _: "Please select a contact to merge with",
        },
      });
      return;
    }

    try {
      setIsMerging(true);
      await mutateAsync();
      setIsMerging(false);
      notify("resources.contacts.merge.success", {
        type: "success",
        messageArgs: {
          _: "Contacts merged successfully",
        },
      });
      redirect(`/contacts/${winnerId}/show`);
      onClose();
    } catch (error) {
      setIsMerging(false);
      notify("resources.contacts.merge.error", {
        type: "error",
        messageArgs: {
          _: "Failed to merge contacts",
        },
      });
      console.error("Merge failed:", error);
    }
  };

  if (!loserContact) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="md:min-w-lg max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {translate("resources.contacts.merge.title", {
              _: "Merge duplicate",
            })}
          </DialogTitle>
          <DialogDescription>
            {translate("resources.contacts.merge.description", {
              _: "Merge this record into a duplicate of the same person.",
            })}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="p-4 bg-primary/5 rounded-lg border border-primary/20">
            <p className="font-medium text-sm">
              {translate("resources.contacts.merge.current_contact", {
                _: "This record (will be deleted)",
              })}
            </p>
            <div className="font-medium text-sm mt-4">{contactOptionText}</div>

            <div className="flex justify-center my-4">
              <ArrowDown className="h-5 w-5 text-muted-foreground" />
            </div>

            <p className="font-medium text-sm mb-2">
              {translate("resources.contacts.merge.target_contact", {
                _: "Record to keep",
              })}
            </p>
            <Form>
              <ReferenceInput
                source="winner_id"
                reference="contacts"
                filter={{ "id@neq": loserContact.id }}
              >
                <AutocompleteInput
                  label=""
                  optionText={contactOptionText}
                  validate={required()}
                  onChange={setWinnerId}
                  defaultValue={suggestedWinnerId}
                  helperText={false}
                />
              </ReferenceInput>
            </Form>
          </div>

          {isMergeBlocked && allContacts && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                {translate("resources.contacts.merge.no_match", {
                  _: "These records do not share a document number, phone or email. Only an administrator can merge them.",
                })}
              </AlertDescription>
            </Alert>
          )}

          {winnerId && !isMergeBlocked && (
            <>
              <div className="space-y-2">
                <p className="font-medium text-sm">
                  {translate("resources.contacts.merge.what_will_be_merged", {
                    _: "What will be merged:",
                  })}
                </p>
                <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                  {notesCount != null && notesCount > 0 && (
                    <li>
                      •{" "}
                      {translate("resources.contacts.merge.notes_reassigned", {
                        smart_count: notesCount,
                      })}
                    </li>
                  )}
                  {tasksCount != null && tasksCount > 0 && (
                    <li>
                      •{" "}
                      {translate("resources.contacts.merge.tasks_reassigned", {
                        smart_count: tasksCount,
                      })}
                    </li>
                  )}
                  {applicationsCount != null && applicationsCount > 0 && (
                    <li>
                      •{" "}
                      {translate(
                        "resources.contacts.merge.applications_moved",
                        {
                          smart_count: applicationsCount,
                        },
                      )}
                    </li>
                  )}
                  {loserContact.phone_jsonb?.length > 0 && (
                    <li>
                      •{" "}
                      {translate("resources.contacts.merge.phones_added", {
                        smart_count: loserContact.phone_jsonb.length,
                      })}
                    </li>
                  )}
                  {loserContact.candidate_code && (
                    <li>
                      {translate("resources.contacts.merge.alias_kept", {
                        code: loserContact.candidate_code,
                        _: `• ID ${loserContact.candidate_code} stays as an alias: searching it opens the kept record`,
                      })}
                    </li>
                  )}
                  {!notesCount &&
                    !tasksCount &&
                    !applicationsCount &&
                    !loserContact.phone_jsonb?.length && (
                      <li className="text-muted-foreground/60">
                        {translate(
                          "resources.contacts.merge.no_additional_data",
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
                  {translate("resources.contacts.merge.warning_title", {
                    _: "This cannot be undone",
                  })}
                </AlertTitle>
                <AlertDescription>
                  {translate("resources.contacts.merge.warning_description", {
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
              ? translate("resources.contacts.merge.merging", {
                  _: "Merging...",
                })
              : translate("resources.contacts.merge.confirm", {
                  _: "Merge",
                })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
