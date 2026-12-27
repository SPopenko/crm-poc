import { AlertTriangle } from "lucide-react";
import {
  useGetList,
  useGetManyReference,
  useGetRecordRepresentation,
  useTranslate,
} from "ra-core";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { Candidate } from "../types";

/** What a merge moves to the kept record, and the confirmation naming it */
export const CandidateMergeSummary = ({
  loserCandidate,
  winnerCandidate,
}: {
  loserCandidate: Candidate;
  winnerCandidate: Candidate;
}) => {
  const translate = useTranslate();
  const getRepresentation = useGetRecordRepresentation("candidates");
  // duplicates often share a name: the ID tells them apart
  const keptName = [
    getRepresentation(winnerCandidate),
    winnerCandidate.candidate_code && `(${winnerCandidate.candidate_code})`,
  ]
    .filter(Boolean)
    .join(" ");

  const { total: tasksCount } = useGetManyReference("tasks", {
    target: "candidate_id",
    id: loserCandidate.id,
    pagination: { page: 1, perPage: 1 },
  });
  const { total: notesCount } = useGetManyReference("candidate_notes", {
    target: "candidate_id",
    id: loserCandidate.id,
    pagination: { page: 1, perPage: 1 },
  });
  const { data: loserApplications } = useGetList("applications", {
    filter: { candidate_id: loserCandidate.id },
    pagination: { page: 1, perPage: 1000 },
  });
  const { data: winnerApplications } = useGetList("applications", {
    filter: { candidate_id: winnerCandidate.id },
    pagination: { page: 1, perPage: 1000 },
  });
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

  return (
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
              {translate("resources.candidates.merge.notes_reassigned", {
                smart_count: notesCount,
              })}
            </li>
          )}
          {tasksCount != null && tasksCount > 0 && (
            <li>
              •{" "}
              {translate("resources.candidates.merge.tasks_reassigned", {
                smart_count: tasksCount,
              })}
            </li>
          )}
          {applicationsCount != null && applicationsCount > 0 && (
            <li>
              •{" "}
              {translate("resources.candidates.merge.applications_moved", {
                smart_count: applicationsCount,
              })}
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
                {translate("resources.candidates.merge.no_additional_data", {
                  _: "No additional data to merge",
                })}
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
            name: keptName,
            _: "All data moves to %{name}. This action cannot be undone.",
          })}
        </AlertDescription>
      </Alert>
    </>
  );
};
