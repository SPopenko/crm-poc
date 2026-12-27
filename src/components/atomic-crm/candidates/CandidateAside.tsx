import { useRecordContext, useTranslate } from "ra-core";
import { EditButton } from "@/components/admin/edit-button";
import { DeleteButton } from "@/components/admin";
import { ReferenceManyField } from "@/components/admin/reference-many-field";
import { ShowButton } from "@/components/admin/show-button";

import { AddTask } from "../tasks/AddTask";
import { TasksIterator } from "../tasks/TasksIterator";
import { TagsListEdit } from "./TagsListEdit";
import { CandidateStatusSelector } from "./CandidateFormInputs";
import { CandidatePersonalInfo } from "./CandidatePersonalInfo";
import { CandidateBackgroundInfo } from "./CandidateBackgroundInfo";
import { AsideSection } from "../misc/AsideSection";
import { TruncatedListContextNotice } from "../misc/TruncatedListNotice";
import type { Candidate } from "../types";
import { CandidateMergeButton } from "./CandidateMergeButton";
import { ExportCandidateButton } from "./ExportCandidateButton";
import { CandidateDocuments } from "./CandidateDocuments";
import { CandidateConsent } from "./CandidateConsent";
import { useCanDeleteCandidate } from "./useCanDeleteCandidate";

export const CandidateAside = ({
  link = "edit",
  showActions = false,
}: {
  link?: "edit" | "show";
  /** Export and merge links, shown on the record page */
  showActions?: boolean;
}) => {
  const canDelete = useCanDeleteCandidate();
  const record = useRecordContext<Candidate>();
  const translate = useTranslate();

  if (!record) return null;

  return (
    <div className="hidden sm:block w-92 min-w-92 text-sm">
      <div className="mb-4 -ml-1">
        {link === "edit" ? (
          <EditButton label="resources.candidates.action.edit" />
        ) : (
          <ShowButton label="resources.candidates.action.show" />
        )}
      </div>

      <AsideSection title={translate("resources.notes.fields.status")}>
        <CandidateStatusSelector />
      </AsideSection>

      <AsideSection
        title={translate("resources.candidates.field_categories.personal_info")}
      >
        <CandidatePersonalInfo />
      </AsideSection>

      <AsideSection
        title={translate("resources.candidates.profile.documents", {
          _: "Documents",
        })}
      >
        <CandidateDocuments />
      </AsideSection>
      <AsideSection
        title={translate("resources.candidates.profile.consent", {
          _: "Consent",
        })}
      >
        <CandidateConsent />
      </AsideSection>

      <AsideSection
        title={translate(
          "resources.candidates.field_categories.background_info",
        )}
      >
        <CandidateBackgroundInfo />
      </AsideSection>

      <AsideSection
        title={translate("resources.tags.name", { smart_count: 2 })}
      >
        <TagsListEdit />
      </AsideSection>

      <AsideSection
        title={translate("resources.tasks.name", { smart_count: 2 })}
      >
        <ReferenceManyField
          target="candidate_id"
          reference="tasks"
          sort={{ field: "due_date", order: "ASC" }}
          perPage={1000}
        >
          <TasksIterator />
          <TruncatedListContextNotice />
        </ReferenceManyField>
        <AddTask />
      </AsideSection>

      {(showActions || link !== "edit") && (
        <div className="mt-6 pt-6 border-t hidden sm:flex flex-col gap-2 items-start">
          <ExportCandidateButton />
          <CandidateMergeButton />
        </div>
      )}
      {link !== "edit" && canDelete && (
        <div className="mt-6 pt-6 border-t hidden sm:flex flex-col gap-2 items-start">
          <DeleteButton
            className="h-6 cursor-pointer hover:bg-destructive/10! text-destructive! border-destructive! focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40"
            size="sm"
          />
        </div>
      )}
    </div>
  );
};
