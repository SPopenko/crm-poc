import { isDeclinedKind } from "../pipelines/stageKinds";
import type { Identifier } from "ra-core";

import type {
  Contact,
  Job,
  JobStatus,
  JobSummary,
  PipelineStage,
} from "../types";

/** Statuses that close a job and offer to reject the remaining candidates */
export const CLOSING_STATUSES: ReadonlyArray<
  Extract<JobStatus, "filled" | "cancelled">
> = ["filled", "cancelled"];

export const JOB_STATUSES: JobStatus[] = ["active", "filled", "cancelled"];

export const isClosingStatus = (
  status: JobStatus,
): status is Extract<JobStatus, "filled" | "cancelled"> =>
  (CLOSING_STATUSES as JobStatus[]).includes(status);

/** Who can apply to a vacancy (free text on the row, these are the choices) */
export const WHO_CAN_APPLY_CHOICES = [
  "Ukrainian and foreign citizens",
  "Ukrainian citizens",
  "Foreign citizens",
];

const WHO_CAN_APPLY_KEYS = ["any", "ukrainian", "foreign"];

/** The shown name of a stored "who can apply" value; free text stays as typed */
export const translateWhoCanApply = (
  value: string,
  translate: (key: string, options?: { _: string }) => string,
): string => {
  const key = WHO_CAN_APPLY_KEYS[WHO_CAN_APPLY_CHOICES.indexOf(value)];
  return key ? translate(`crm.who_can_apply.${key}`, { _: value }) : value;
};

/** Default values of a new vacancy (status Active, recruiter left empty) */
export const getNewJobDefaults = (companyId?: Identifier): Partial<Job> => ({
  status: "active",
  openings: 1,
  skills: [],
  is_public: true,
  who_can_apply: WHO_CAN_APPLY_CHOICES[0],
  sales_id: null,
  ...(companyId != null ? { company_id: companyId } : {}),
});

/** "N of M filled" numbers of a job */
export const getFilledLabelArgs = (
  job: Pick<JobSummary, "placed_count" | "openings">,
) => ({ filled: job.placed_count ?? 0, openings: job.openings ?? 1 });

/** Salary range of a job as text, null when no bound is set */
export const formatSalaryRange = (
  min: number | null | undefined,
  max: number | null | undefined,
  locale?: string,
): string | null => {
  const format = (value: number) => value.toLocaleString(locale);
  if (min && max) return `${format(min)} – ${format(max)}`;
  if (min) return `≥ ${format(min)}`;
  if (max) return `≤ ${format(max)}`;
  return null;
};

export type MiniBarSegment = {
  stageId: Identifier;
  name: string;
  count: number;
};

/**
 * Pipeline mini-bar of a jobs list row: one segment per non-rejected stage of
 * the job's pipeline, in stage order, with the count of jobs_summary.stage_counts.
 */
export const getMiniBarSegments = (
  stages: Pick<PipelineStage, "id" | "name" | "kind" | "position">[],
  stageCounts: Record<string, number> | null | undefined,
): MiniBarSegment[] =>
  stages
    .filter((stage) => !isDeclinedKind(stage.kind))
    .sort((a, b) => a.position - b.position)
    .map((stage) => ({
      stageId: stage.id,
      name: stage.name,
      count: Number(stageCounts?.[String(stage.id)] ?? 0),
    }));

/** Source of an application a recruiter adds by hand */
export const MANUAL_SOURCE = "manual";

/** Candidate search of the "Add candidates" dialog: name, ID, phone, tag or a skill */
export const matchesCandidateSearch = (
  contact: Pick<
    Contact,
    | "first_name"
    | "last_name"
    | "title"
    | "skills"
    | "candidate_code"
    | "phone_jsonb"
  >,
  search: string,
  tagNames: string[] = [],
): boolean => {
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = [
    contact.first_name,
    contact.last_name,
    contact.title,
    contact.candidate_code,
    ...(Array.isArray(contact.phone_jsonb) ? contact.phone_jsonb : []).map(
      (phone) => phone?.number,
    ),
    ...tagNames,
    ...(contact.skills ?? []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return terms.every((term) => haystack.includes(term));
};
