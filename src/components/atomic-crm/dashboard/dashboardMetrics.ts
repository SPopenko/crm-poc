import { isDeclinedKind, isRecommendedKind } from "../pipelines/stageKinds";
import {
  addDays,
  endOfWeek,
  isSameDay,
  startOfDay,
  startOfWeek,
  subDays,
} from "date-fns";
import type { Identifier } from "ra-core";

import type {
  ApplicationSummary,
  Interview,
  PipelineStage,
  PlacementSummary,
  StageKind,
} from "../types";

/**
 * Pure computations behind the recruiter dashboard widgets. Widgets fetch
 * scoped rows (Mine / Everyone) and derive their numbers here, so the rules
 * live in one tested place whatever the data provider.
 */

export const PLACEMENT_WINDOW_DAYS = 90;

/** Weeks start on Monday for the "this week" KPIs */
const WEEK_OPTIONS = { weekStartsOn: 1 } as const;

export const placementWindowStart = (now: Date): Date =>
  startOfDay(subDays(now, PLACEMENT_WINDOW_DAYS));

/** Placements made in the last 90 days (from local midnight 90 days ago) */
export const placementsInWindow = <
  T extends Pick<PlacementSummary, "placed_at">,
>(
  placements: T[],
  now: Date,
): T[] => {
  const start = placementWindowStart(now);
  return placements.filter((placement) => {
    const placedAt = new Date(placement.placed_at);
    return placedAt >= start && placedAt <= now;
  });
};

export const totalFees = (
  placements: Array<Pick<PlacementSummary, "fee_amount">>,
): number =>
  placements.reduce(
    (total, placement) => total + (Number(placement.fee_amount) || 0),
    0,
  );

export interface DayGroups<T> {
  today: T[];
  tomorrow: T[];
  later: T[];
}

/**
 * Groups items by the user's local day. Items before today are dropped; the
 * input order is kept inside each group.
 */
export const groupByLocalDay = <T>(
  items: T[],
  getDate: (item: T) => string,
  now: Date,
): DayGroups<T> => {
  const today = startOfDay(now);
  const tomorrow = addDays(today, 1);
  return items.reduce<DayGroups<T>>(
    (groups, item) => {
      const date = new Date(getDate(item));
      if (date < today) return groups;
      if (isSameDay(date, today)) {
        return { ...groups, today: [...groups.today, item] };
      }
      if (isSameDay(date, tomorrow)) {
        return { ...groups, tomorrow: [...groups.tomorrow, item] };
      }
      return { ...groups, later: [...groups.later, item] };
    },
    { today: [], tomorrow: [], later: [] },
  );
};

export const isActiveStageKind = (kind: StageKind | undefined): boolean =>
  kind != null && !isRecommendedKind(kind) && !isDeclinedKind(kind);

const isWithin = (value: string | null | undefined, from: Date, to: Date) => {
  if (!value) return false;
  const date = new Date(value);
  return date >= from && date <= to;
};

export interface PipelineHealth {
  activeCount: number;
  submissionsThisWeek: number;
  interviewsThisWeek: number;
  offersOut: number;
  overSla: ApplicationSummary[];
}

export const computePipelineHealth = ({
  applications,
  interviews,
  stages,
  now,
}: {
  applications: ApplicationSummary[];
  interviews: Array<Pick<Interview, "scheduled_at" | "status">>;
  stages: Array<Pick<PipelineStage, "id" | "sla_days">>;
  now: Date;
}): PipelineHealth => {
  const weekStart = startOfWeek(now, WEEK_OPTIONS);
  const weekEnd = endOfWeek(now, WEEK_OPTIONS);
  const slaByStage = new Map(
    stages.map((stage) => [String(stage.id), stage.sla_days]),
  );
  const active = applications.filter((application) =>
    isActiveStageKind(application.stage_kind),
  );
  return {
    activeCount: active.length,
    submissionsThisWeek: applications.filter((application) =>
      isWithin(application.submitted_at, weekStart, weekEnd),
    ).length,
    interviewsThisWeek: interviews.filter(
      (interview) =>
        interview.status !== "cancelled" &&
        isWithin(interview.scheduled_at, weekStart, weekEnd),
    ).length,
    offersOut: active.filter(
      (application) => application.stage_kind === "offer",
    ).length,
    overSla: active.filter((application) => {
      const slaDays = slaByStage.get(String(application.stage_id));
      return slaDays != null && application.days_in_stage > slaDays;
    }),
  };
};

/** Keeps the interviews of the applications in scope */
export const interviewsInScope = <T extends Pick<Interview, "application_id">>(
  interviews: T[],
  applicationIds: Set<string>,
): T[] =>
  interviews.filter((interview) =>
    applicationIds.has(String(interview.application_id)),
  );

/** Non-empty stage counts of a job, in pipeline order, rejected excluded */
export const stageChips = (
  stageCounts: Record<string, number>,
  pipelineId: Identifier,
  stages: PipelineStage[],
): Array<{ stage: PipelineStage; count: number }> =>
  stages
    .filter(
      (stage) =>
        String(stage.pipeline_id) === String(pipelineId) &&
        !isDeclinedKind(stage.kind) &&
        (stageCounts[String(stage.id)] ?? 0) > 0,
    )
    .sort((a, b) => a.position - b.position)
    .map((stage) => ({ stage, count: stageCounts[String(stage.id)] }));

/** The job page URL that opens the application panel */
export const applicationPath = (
  jobId: Identifier,
  applicationId: Identifier,
): string => `/jobs/${jobId}/show?application=${applicationId}`;
