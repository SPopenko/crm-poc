import { startOfToday } from "date-fns/startOfToday";
import { endOfToday } from "date-fns/endOfToday";
import { endOfTomorrow } from "date-fns/endOfTomorrow";
import { endOfWeek } from "date-fns/endOfWeek";

import { isAfter, max } from "date-fns";

/** Weeks start on Monday, as in the dashboard figures */
const WEEK_OPTIONS = { weekStartsOn: 1 } as const;

type Task = {
  due_date: string;
  done_date?: string | null;
};

export const isDone = (task: Task) => task.done_date != null;

// A task is recently done if it was marked as done less than 5 minutes ago
// useful to keep recently done tasks in the list to avoid flickering when a task is marked as done while the user is consulting the list of tasks. It gives a chance to the user to see that the task was marked as done and then it will disappear after 5 minutes.
export const isRecentlyDone = (task: Task) =>
  task.done_date != null &&
  isAfter(new Date(task.done_date), new Date(recentlyDoneSince()));

export const recentlyDoneSince = () =>
  new Date(Date.now() - 5 * 60 * 1000).toISOString();

// A task may have no due date: it counts as due later
export const isOverdue = (dateString: string) => {
  if (!dateString) return false;
  return new Date(dateString) < startOfToday();
};

export const isDueToday = (dateString: string) => {
  const dueDate = new Date(dateString);
  return dueDate >= startOfToday() && dueDate < endOfToday();
};

export const isDueTomorrow = (dateString: string) => {
  const dueDate = new Date(dateString);
  return dueDate >= endOfToday() && dueDate < endOfTomorrow();
};

/** "Later" starts after this week, and after tomorrow on a Sunday */
const startOfLater = () =>
  max([endOfTomorrow(), endOfWeek(new Date(), WEEK_OPTIONS)]);

export const isDueThisWeek = (dateString: string) => {
  const dueDate = new Date(dateString);
  return dueDate >= endOfTomorrow() && dueDate < startOfLater();
};

export const isDueLater = (dateString: string) => {
  if (!dateString) return true;
  return new Date(dateString) >= startOfLater();
};

/**
 * The due date of a postponed task: `days` after the user's local today, at the
 * task's local time of day (the current time when it has no due date).
 */
export const postponedDueDate = (
  dueDate: string | null | undefined,
  days: number,
): string => {
  const now = new Date();
  const time = dueDate ? new Date(dueDate) : now;
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + days,
    time.getHours(),
    time.getMinutes(),
    time.getSeconds(),
    time.getMilliseconds(),
  ).toISOString();
};
