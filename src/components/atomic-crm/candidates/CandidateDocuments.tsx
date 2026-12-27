import { useRecordContext, useTranslate } from "ra-core";

import { getDocumentTypeLabel } from "./candidateFields";
import { CircleAlert } from "lucide-react";

import type { Candidate } from "../types";
import { CandidateResume } from "./CandidateResume";

/**
 * Aside "Documents": the identity document and the resume, with the missing
 * ones flagged so the recruiter knows what to ask the candidate for.
 */
export const CandidateDocuments = () => {
  const translate = useTranslate();
  const record = useRecordContext<Candidate>();
  if (!record) return null;
  const hasIdentityDocument = Boolean(
    record.document_type?.trim() || record.document_number?.trim(),
  );
  const hasResume = Boolean(record.resume?.src || record.resume_text);

  return (
    <ul className="space-y-1 text-sm">
      <li>
        {hasIdentityDocument ? (
          <span>
            {[
              getDocumentTypeLabel(record.document_type, translate),
              record.document_number,
            ]
              .filter(Boolean)
              .join(" ")}
          </span>
        ) : (
          <MissingDocument>
            {translate(
              "resources.candidates.profile.identity_document_missing",
              {
                _: "Identity document: missing",
              },
            )}
          </MissingDocument>
        )}
      </li>
      <li>{hasResume ? <CandidateResume /> : <MissingResume />}</li>
    </ul>
  );
};

const MissingResume = () => {
  const translate = useTranslate();
  return (
    <MissingDocument>
      {translate("resources.candidates.profile.resume_missing", {
        _: "Resume: missing",
      })}
    </MissingDocument>
  );
};

const MissingDocument = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex items-center gap-1 text-destructive">
    <CircleAlert className="size-4" />
    {children}
  </span>
);
