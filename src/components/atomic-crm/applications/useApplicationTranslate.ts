import { useCallback } from "react";
import { useTranslate } from "ra-core";

/**
 * English defaults of the application panel strings (E06). Keys live under
 * `crm.application_panel.*` so a locale catalog can override them; until then
 * every locale falls back to these. Kept here, not in the shared message
 * catalogs, so parallel epics don't collide on those files.
 */
export const applicationPanelMessages = {
  candidate_at_vacancy: "%{vacancy} at %{unit}",
  stage: "Stage",
  in_stage_for:
    "In this stage for %{smart_count} day |||| In this stage for %{smart_count} days",
  submitted_by: "Submitted by %{name} on %{date}",
  submitted_on: "Submitted on %{date}",
  rejected: "Declined: %{reason}",
  applied_via: "Applied via %{source} on %{date}",
  added_manually: "Added manually on %{date}",
  reopen: "Reopen",
  reopened: "Application reopened",
  call: "Call",
  email: "Email",
  whatsapp: "WhatsApp",
  interviews: "Interviews",
  no_interviews: "No interviews yet.",
  schedule_interview: "Schedule interview",
  schedule: "Schedule",
  schedule_title: "Schedule an interview with %{name}",
  schedule_body:
    "The candidate moves to Interview. Schedule the interview now, or skip and do it later.",
  contact_point: "With (unit contact point)",
  with_contact_point: "With %{name}",
  skip: "Skip",
  log_outcome: "Log outcome",
  log_outcome_title: "Interview outcome for %{name}",
  interview_scheduled: "Interview scheduled",
  outcome_saved: "Interview outcome saved",
  date: "Date",
  time: "Time",
  reschedule: "Reschedule",
  reschedule_title: "Reschedule the interview with %{name}",
  interview_rescheduled: "Interview rescheduled",
  cancel_action: "Cancel",
  cancel_interview: "Cancel interview",
  keep_interview: "Keep interview",
  cancel_interview_title: "Cancel the interview with %{name}?",
  cancel_interview_body:
    "Its task is closed. A cancelled interview cannot be scheduled again; you can create a new one.",
  interview_cancelled: "Interview cancelled",
  duration: "Duration (minutes)",
  minutes_short: "%{count} min",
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
  outcome_reject: "Decline",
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
  remove_title: "Remove %{name} from this vacancy?",
  remove_content:
    "The application, its interviews and its stage history will be deleted. Notes stay on the candidate.",
  removed: "Candidate removed from the pipeline",
  reject: "Decline",
  reject_title: "Decline %{name} for %{vacancy}",
  rejection_reason: "Reason",
  rejection_note: "Note",
  panel_title: "Application",
  list_title: "Applications",
  candidate: "Candidate",
  vacancy: "Vacancy",
  unit: "Unit",
  days_in_stage: "Days in stage",
  save: "Save",
  start: "Start",
  recruiter: "Recruiter",
  all_recruiters: "All recruiters",
  period: "Period",
  period_all: "All time",
  period_30: "Last 30 days",
  period_90: "Last 90 days",
  period_year: "This year",
  letter_title: "Recommendation letter",
  letter_open: "Open letter",
  letter_tag: "Letter issued",
  letter_issued: "Letter %{number} issued on %{date}",
  letter_print: "Print or save as PDF",
  letter_close: "Close",
  letter_heading: "RECOMMENDATION LETTER",
  letter_no: "No. %{number}",
  letter_prepared_by: "Prepared by %{name}",
  recommend_title: "Recommend %{name}",
  recommend_body:
    "The unit decided after the interview. The letter is generated from the template in Settings with the record data; adjust anything before confirming.",
  decision_date: "Decision date",
  letter_number: "Letter number",
  decision_comment: "Comment",
  letter_attached_note:
    "Letter %{number} will be attached to the candidate record. Missing data blocks issuing.",
  letter_interview_without_result:
    "An interview has no result yet, so the letter does not mention it. Log its outcome first if it took place.",
  letter_number_taken:
    "This letter number is already used. Check the new number and confirm again.",
  letter_missing:
    "The letter cannot be issued: %{fields} missing on the record.",
  mark_filled: "Mark vacancy as filled",
  mark_filled_help:
    "%{filled} of %{openings} opening filled with this recommendation |||| %{filled} of %{openings} openings filled with this recommendation",
  decline_rest:
    "Decline the %{smart_count} other active candidate |||| Decline the %{smart_count} other active candidates",
  decline_rest_help: "They move to Declined with the reason %{reason}",
  confirm_recommend: "Confirm recommendation",
  recommended_done: "%{name} recommended, letter %{number} issued",
  letter_template_help:
    "One template for every unit. When a candidate moves into Recommended, the Recommend dialog fills it with the record and vacancy data; the recruiter can read it before confirming. The letter is attached to the application and can be printed or saved as a PDF.",
  letter_number_format: "Letter number format",
  letter_number_hint: "Use [year] and [sequence]. Next number: %{number}",
  letter_signer: "Signer",
  letter_signer_hint:
    "Printed under the letter. Leave empty to use the vacancy decision maker.",
  letter_body: "Body",
  letter_insert_field: "Insert a field",
  letter_required_note:
    "* Required: if the record lacks this value, the letter cannot be issued and the dialog names what is missing.",
  letter_preview: "Preview",
  letter_sample: "Sample candidate",
  letter_reset: "Reset to default",
  timeline_letter: "Recommendation letter %{number} issued",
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
