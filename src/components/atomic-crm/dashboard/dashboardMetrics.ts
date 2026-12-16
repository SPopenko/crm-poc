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
  StageKind,
} from "../types";

/**
 * Pure computations behind the recruiter dashboard widgets. Widgets fetch
 * scoped rows (Mine / Everyone) and derive their numbers here, so the rules
 * live in one tested place whatever the data provider.
 */

export const RECOMMENDATION_WINDOW_DAYS = 90;
/** A card stays "stuck" once it has sat in a stage for more than this many days */
export const STUCK_DAYS = 7;

/** Weeks start on Monday for the "this week" KPIs */
const WEEK_OPTIONS = { weekStartsOn: 1 } as const;

export const recommendationWindowStart = (now: Date): Date =>
  startOfDay(subDays(now, RECOMMENDATION_WINDOW_DAYS));

/** Applications that reached a recommended stage in the last 90 days, newest first */
export const recommendationsInWindow = <
  T extends Pick<ApplicationSummary, "stage_kind" | "stage_entered_at">,
>(
  applications: T[],
  now: Date,
): T[] => {
  const start = recommendationWindowStart(now);
  return applications
    .filter((application) => {
      const enteredAt = new Date(application.stage_entered_at);
      return (
        isRecommendedKind(application.stage_kind) &&
        enteredAt >= start &&
        enteredAt <= now
      );
    })
    .sort(
      (a, b) =>
        new Date(b.stage_entered_at).getTime() -
        new Date(a.stage_entered_at).getTime(),
    );
};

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
  lettersThisWeek: number;
  stuck: ApplicationSummary[];
}

export const computePipelineHealth = ({
  applications,
  interviews,
  letterDates = [],
  now,
}: {
  applications: ApplicationSummary[];
  interviews: Array<Pick<Interview, "scheduled_at" | "status">>;
  /** Issue dates of the recommendation letters in scope (none until letters exist) */
  letterDates?: string[];
  now: Date;
}): PipelineHealth => {
  const weekStart = startOfWeek(now, WEEK_OPTIONS);
  const weekEnd = endOfWeek(now, WEEK_OPTIONS);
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
    lettersThisWeek: letterDates.filter((date) =>
      isWithin(date, weekStart, weekEnd),
    ).length,
    stuck: active.filter(
      (application) => application.days_in_stage > STUCK_DAYS,
    ),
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
