import type { Identifier } from "ra-core";

import type {
  Contact,
  EmploymentType,
  Job,
  JobStatus,
  JobSummary,
  JobType,
  PipelineStage,
} from "../types";

/** Statuses that close a job and offer to reject the remaining candidates */
export const CLOSING_STATUSES: ReadonlyArray<
  Extract<JobStatus, "filled" | "cancelled">
> = ["filled", "cancelled"];

export const JOB_STATUSES: JobStatus[] = [
  "open",
  "on_hold",
  "filled",
  "cancelled",
];

export const isClosingStatus = (
  status: JobStatus,
): status is Extract<JobStatus, "filled" | "cancelled"> =>
  (CLOSING_STATUSES as JobStatus[]).includes(status);

/**
 * Values a job type prefills in the job form: its pipeline and, when it has
 * one, its default employment type. A job type without a default employment
 * type keeps the current value.
 */
export const getJobTypeDefaults = (
  jobType: Pick<JobType, "pipeline_id" | "default_employment_type">,
): { pipeline_id: Identifier; employment_type?: EmploymentType } =>
  jobType.default_employment_type
    ? {
        pipeline_id: jobType.pipeline_id,
        employment_type: jobType.default_employment_type,
      }
    : { pipeline_id: jobType.pipeline_id };

/** Default values of a new job (the pipeline comes from the job type) */
export const getNewJobDefaults = (
  salesId: Identifier | undefined,
  companyId?: Identifier,
): Partial<Job> => ({
  status: "open",
  workplace: "hybrid",
  employment_type: "permanent",
  openings: 1,
  skills: [],
  sales_id: salesId,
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
    .filter((stage) => stage.kind !== "rejected")
    .sort((a, b) => a.position - b.position)
    .map((stage) => ({
      stageId: stage.id,
      name: stage.name,
      count: Number(stageCounts?.[String(stage.id)] ?? 0),
    }));

/** Candidate search of the "Add candidates" dialog: name, title or a skill */
export const matchesCandidateSearch = (
  contact: Pick<Contact, "first_name" | "last_name" | "title" | "skills">,
  search: string,
): boolean => {
  const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = [
    contact.first_name,
    contact.last_name,
    contact.title,
    ...(contact.skills ?? []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return terms.every((term) => haystack.includes(term));
};

/**
 * Default stage mapping when switching a job to another pipeline: the first
 * stage of the same kind, otherwise the stage at the same rank, otherwise the
 * entry stage of the new pipeline.
 */
export const getDefaultStageMapping = (
  currentStages: Pick<PipelineStage, "id" | "kind" | "position">[],
  newStages: Pick<PipelineStage, "id" | "kind" | "position">[],
): Record<string, Identifier> => {
  const ordered = [...newStages].sort((a, b) => a.position - b.position);
  const currentOrdered = [...currentStages].sort(
    (a, b) => a.position - b.position,
  );
  const entry = ordered.find((stage) => stage.kind === "active") ?? ordered[0];
  return Object.fromEntries(
    currentOrdered.map((stage, rank) => {
      const sameKind = ordered.find(
        (candidate) => candidate.kind === stage.kind,
      );
      const target =
        sameKind ??
        (stage.kind === "active" ? ordered[rank] : undefined) ??
        entry;
      return [String(stage.id), target?.id];
    }),
  );
};
