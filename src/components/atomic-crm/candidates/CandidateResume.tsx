import { useState } from "react";
import { useRecordContext, useTranslate } from "ra-core";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { namedDownloadUrl } from "../providers/commons/attachments";
import type { Candidate } from "../types";

/** Aside "Resume": link to the uploaded file and the pasted resume text */
export const CandidateResume = () => {
  const translate = useTranslate();
  const record = useRecordContext<Candidate>();
  const [isTextOpen, setTextOpen] = useState(false);
  if (!record) return null;
  const resume = record.resume?.src ? record.resume : null;
  if (!resume && !record.resume_text) {
    return (
      <p className="text-sm text-muted-foreground">
        {translate("resources.candidates.profile.no_resume", {
          _: "No resume yet. Edit the candidate to upload one.",
        })}
      </p>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1">
      {resume && (
        <a
          href={namedDownloadUrl(resume.src!, resume.title, resume.type)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-sm underline hover:no-underline"
        >
          <FileText className="size-4" />
          {resume.title ||
            translate("resources.candidates.profile.open_resume", {
              _: "Open resume",
            })}
        </a>
      )}
      {record.resume_text && (
        <>
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0"
            onClick={() => setTextOpen(true)}
          >
            {translate("resources.candidates.profile.view_resume_text", {
              _: "View text",
            })}
          </Button>
          <Dialog open={isTextOpen} onOpenChange={setTextOpen}>
            <DialogContent className="sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>
                  {translate("resources.candidates.profile.resume", {
                    _: "Resume",
                  })}
                </DialogTitle>
              </DialogHeader>
              <div className="max-h-[70vh] overflow-y-auto whitespace-pre-wrap text-sm">
                {record.resume_text}
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
};
