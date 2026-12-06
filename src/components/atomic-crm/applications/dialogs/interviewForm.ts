import type { Identifier } from "ra-core";

import type { Interview, InterviewFormat } from "../../types";

export const INTERVIEW_FORMATS: InterviewFormat[] = [
  "video",
  "phone",
  "on_site",
];
const DEFAULT_DURATION_MINUTES = 60;
const DEFAULT_HOUR = "10:00";

export interface InterviewFormValues {
  date: string;
  time: string;
  duration: string;
  format: InterviewFormat;
  location: string;
  interviewers: string;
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
    duration: String(DEFAULT_DURATION_MINUTES),
    format: "video",
    location: "",
    interviewers: "",
    notes: "",
  };
};

export const isInterviewFormValid = (values: InterviewFormValues) =>
  values.date !== "" && values.time !== "";

/** The interviews row for the form values (date and time are local) */
export const toInterviewData = (
  values: InterviewFormValues,
  {
    applicationId,
    stageId,
    salesId,
  }: {
    applicationId: Identifier;
    stageId: Identifier;
    salesId?: Identifier | null;
  },
): Omit<Interview, "id"> => ({
  application_id: applicationId,
  stage_id: stageId,
  scheduled_at: new Date(`${values.date}T${values.time}`).toISOString(),
  duration_minutes: Number(values.duration) || DEFAULT_DURATION_MINUTES,
  format: values.format,
  location: values.location.trim() || null,
  interviewers: values.interviewers.trim() || null,
  status: "scheduled",
  sales_id: salesId ?? null,
});
