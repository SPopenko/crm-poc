import { useCallback } from "react";
import type { Identifier } from "ra-core";
import { useDataProvider, useGetIdentity, useTranslate } from "ra-core";

import type { Interview } from "../../types";
import { toInterviewData, type InterviewFormValues } from "./interviewForm";

/**
 * Creates an interview for an application (flows.md §3). Its notes, when
 * given, become a "meeting" note on the application.
 */
export const useScheduleInterview = () => {
  const dataProvider = useDataProvider();
  const { identity } = useGetIdentity();
  const translate = useTranslate();
  return useCallback(
    async (
      values: InterviewFormValues,
      {
        application,
        stageId,
        saveNotes = true,
      }: {
        application: { id: Identifier; candidate_id: Identifier };
        stageId: Identifier;
        /** False when the caller saves the notes itself (e.g. with the stage move) */
        saveNotes?: boolean;
      },
    ): Promise<Interview> => {
      const { data } = await dataProvider.create<Interview>("interviews", {
        data: toInterviewData(values, {
          applicationId: application.id,
          stageId,
          staffId: identity?.id,
        }),
      });
      // the interview also shows up as a task for the recruiter, due at the
      // interview time, next to the CRM's own interview calendar
      await dataProvider.create("tasks", {
        data: {
          candidate_id: application.candidate_id,
          application_id: application.id,
          interview_id: data.id,
          type: "interview",
          text: values.contactPoint.trim()
            ? translate("crm.application_panel.interview_task_with", {
                _: "Interview with %{name}",
                name: values.contactPoint.trim(),
              })
            : translate("crm.application_panel.interview_task", {
                _: "Interview",
              }),
          due_date: data.scheduled_at,
          staff_id: identity?.id ?? null,
        },
      });
      if (saveNotes && values.notes.trim()) {
        await dataProvider.create("candidate_notes", {
          data: {
            candidate_id: application.candidate_id,
            application_id: application.id,
            text: values.notes.trim(),
            type: "meeting",
            date: new Date().toISOString(),
            staff_id: identity?.id ?? null,
          },
        });
      }
      return data;
    },
    [dataProvider, identity?.id, translate],
  );
};
