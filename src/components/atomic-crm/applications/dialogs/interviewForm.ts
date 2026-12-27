import type { Identifier } from "ra-core";

import type { Interview, InterviewFormat } from "../../types";

const DEFAULT_FORMAT: InterviewFormat = "video";
const DEFAULT_DURATION_MINUTES = 60;
const DEFAULT_HOUR = "10:00";

export interface InterviewFormValues {
  date: string;
  time: string;
  /** Name of the unit contact point the interview is with (may be empty) */
  contactPoint: string;
  notes: string;
}

const pad = (value: number) => String(value).padStart(2, "0");
const toLocalDate = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Tomorrow at 10:00, local time */
export const defaultInterviewValues = (
  today: Date = new Date(),
): InterviewFormValues => {
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  return {
    date: toLocalDate(tomorrow),
    time: DEFAULT_HOUR,
    contactPoint: "",
    notes: "",
  };
};

type DateTimeValues = Pick<InterviewFormValues, "date" | "time">;

export const isInterviewFormValid = (values: DateTimeValues) =>
  values.date !== "" && values.time !== "";

/** The local date and time of a stored instant, as the form fields show it */
export const toLocalDateTime = (scheduledAt: string): DateTimeValues => {
  const date = new Date(scheduledAt);
  return {
    date: toLocalDate(date),
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  };
};

/**
 * The instant of a rescheduled interview. Unchanged fields keep the stored one:
 * they cannot tell its seconds, nor which of the two 01:30 of a DST night.
 */
export const rescheduledAt = (
  values: DateTimeValues,
  previous: string,
): string => {
  const shown = toLocalDateTime(previous);
  return shown.date === values.date && shown.time === values.time
    ? previous
    : new Date(`${values.date}T${values.time}`).toISOString();
};

/** The interviews row for the form values (date and time are local) */
export const toInterviewData = (
  values: InterviewFormValues,
  {
    applicationId,
    stageId,
    staffId,
  }: {
    applicationId: Identifier;
    stageId: Identifier;
    staffId?: Identifier | null;
  },
): Omit<Interview, "id"> => ({
  application_id: applicationId,
  stage_id: stageId,
  scheduled_at: new Date(`${values.date}T${values.time}`).toISOString(),
  duration_minutes: DEFAULT_DURATION_MINUTES,
  format: DEFAULT_FORMAT,
  location: null,
  interviewers: values.contactPoint.trim() || null,
  status: "scheduled",
  staff_id: staffId ?? null,
});
