import { useCallback } from "react";
import { useTranslate } from "ra-core";

/**
 * English defaults of the application panel strings (E06). Keys live under
 * `crm.application_panel.*` so a locale catalog can override them; until then
 * every locale falls back to these. Kept here, not in the shared message
 * catalogs, so parallel epics don't collide on those files.
 */
export const applicationPanelMessages = {
  candidate_at_job: "%{job} at %{company}",
  stage: "Stage",
  in_stage_for:
    "In this stage for %{smart_count} day |||| In this stage for %{smart_count} days",
  submitted_by: "Submitted by %{name} on %{date}",
  submitted_on: "Submitted on %{date}",
  rejected: "Rejected: %{reason}",
  reopen: "Reopen",
  reopened: "Application reopened",
  call: "Call",
  email: "Email",
  whatsapp: "WhatsApp",
  interviews: "Interviews",
  no_interviews: "No interviews yet.",
  schedule_interview: "Schedule interview",
  schedule: "Schedule",
  skip: "Skip",
  log_outcome: "Log outcome",
  log_outcome_title: "Interview outcome for %{name}",
  interview_scheduled: "Interview scheduled",
  outcome_saved: "Interview outcome saved",
  date: "Date",
  time: "Time",
  duration: "Duration (minutes)",
  format: "Format",
  location: "Location or link",
  interviewers: "Interviewers",
  notes: "Notes",
  status: "Status",
  outcome: "Outcome",
  rating: "Rating",
  feedback: "Feedback",
  rating_label: "%{smart_count} out of 5",
  format_phone: "Phone",
  format_video: "Video",
  format_on_site: "On site",
  status_scheduled: "Scheduled",
  status_completed: "Completed",
  status_no_show: "No-show",
  status_cancelled: "Cancelled",
  outcome_advance: "Advance",
  outcome_hold: "Hold",
  outcome_reject: "Reject",
  advance_title: "Move %{name} to %{stage}?",
  advance_body:
    "The interview went well. Move the candidate to the next stage?",
  move: "Move",
  not_now: "Not now",
  history: "Stage history",
  no_history: "No stage moves yet.",
  history_by: "%{date} by %{name}",
  notes_title: "Notes about this application",
  note_placeholder: "Add a note about this application…",
  add_note: "Add note",
  no_notes: "No notes yet.",
  note_added: "Note added",
  remove: "Remove from pipeline",
  remove_title: "Remove %{name} from this job?",
  remove_content:
    "The application, its interviews and its stage history will be deleted. Notes stay on the candidate.",
  removed: "Candidate removed from the pipeline",
  reject: "Reject",
  reject_title: "Reject %{name} for %{job}",
  rejection_reason: "Reason",
  rejection_note: "Note",
  panel_title: "Application",
  list_title: "Applications",
  candidate: "Candidate",
  job: "Job",
  client: "Client",
  days_in_stage: "Days in stage",
} as const;

export type ApplicationPanelMessageKey = keyof typeof applicationPanelMessages;

/** Translates an application panel key, falling back to its English default */
export const useApplicationTranslate = () => {
  const translate = useTranslate();
  return useCallback(
    (key: ApplicationPanelMessageKey, options: Record<string, unknown> = {}) =>
      translate(`crm.application_panel.${key}`, {
        _: applicationPanelMessages[key],
        ...options,
      }),
    [translate],
  );
};
