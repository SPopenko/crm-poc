import {
  isClosedKind,
  isDeclinedKind,
  STAGE_KINDS,
} from "../pipelines/stageKinds";
import {
  addDays,
  endOfWeek,
  isSameDay,
  startOfDay,
  startOfWeek,
  subDays,
} from "date-fns";
import type { Identifier } from "ra-core";

import type { PipelineStage } from "../types";

/**
 * Pure rules behind the recruiter dashboard widgets (date windows, grouping).
 * Counting and filtering happen in the database, so figures stay right at any
 * data size.
 */

export const RECOMMENDATION_WINDOW_DAYS = 90;
/** A card stays "stuck" once it has sat in a stage for more than this many days */
export const STUCK_DAYS = 7;

/** Weeks start on Monday for the "this week" KPIs */
const WEEK_OPTIONS = { weekStartsOn: 1 } as const;

export const recommendationWindowStart = (now: Date): Date =>
  startOfDay(subDays(now, RECOMMENDATION_WINDOW_DAYS));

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
      // Also drops dates that cannot be read
      if (!(date >= today)) return groups;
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

/** The current week, for the "this week" KPIs */
export const weekRange = (now: Date) => ({
  start: startOfWeek(now, WEEK_OPTIONS),
  end: endOfWeek(now, WEEK_OPTIONS),
});

/** Stage kinds of an application that is neither recommended nor declined */
export const ACTIVE_STAGE_KINDS_FILTER = `(${STAGE_KINDS.filter(
  (kind) => !isClosedKind(kind),
)
  .map((kind) => `"${kind}"`)
  .join(",")})`;

/** Non-empty stage counts of a vacancy, in pipeline order, rejected excluded */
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

/** The vacancy page URL that opens the application panel */
export const applicationPath = (
  vacancyId: Identifier,
  applicationId: Identifier,
): string => `/vacancies/${vacancyId}/show?application=${applicationId}`;
