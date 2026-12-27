import { useMemo } from "react";
import {
  type Identifier,
  useGetIdentity,
  useGetList,
  useTimeout,
  useTranslate,
} from "ra-core";
import { useIsMobile } from "@/hooks/use-mobile";

import type { Task as TaskRecord } from "../types";
import { LoadError } from "../misc/LoadError";
import { TruncatedListNotice } from "../misc/TruncatedListNotice";
import { TaskListFilter } from "./TasksListFilter";
import {
  isDone,
  isDueLater,
  isDueThisWeek,
  isDueToday,
  isDueTomorrow,
  isOverdue,
  isRecentlyDone,
  recentlyDoneSince,
} from "./tasksPredicate";

export const TasksListByDueDate = ({
  filterByCandidate,
  emptyPlaceholder,
  pendingPlaceholder,
}: {
  filterByCandidate?: Identifier;
  emptyPlaceholder?: React.ReactNode;
  pendingPlaceholder?: React.ReactNode;
}) => {
  const { identity } = useGetIdentity();
  const isMobile = useIsMobile();
  const translate = useTranslate();

  // Open and just-completed tasks are asked for separately: completed ones pile
  // up, and would push open tasks past the API row limit.
  const recentSince = useMemo(recentlyDoneSince, []);
  const ownerFilter =
    filterByCandidate != null
      ? { candidate_id: filterByCandidate }
      : { staff_id: identity?.id };
  const listParams = (doneFilter: Record<string, unknown>) => ({
    pagination: { page: 1, perPage: 1000 },
    sort: { field: "due_date", order: "ASC" as const },
    filter: { ...ownerFilter, ...doneFilter },
  });
  const enabled = filterByCandidate != null ? true : !!identity;
  const open = useGetList<TaskRecord>(
    "tasks",
    listParams({ "done_date@is": null }),
    { enabled },
  );
  const justDone = useGetList<TaskRecord>(
    "tasks",
    listParams({ "done_date@gt": recentSince }),
    { enabled },
  );
  const isPending = open.isPending || justDone.isPending;

  const showCandidate = filterByCandidate == null;

  const ongoingTasks = useMemo(() => {
    // A task just ticked can still be in the open list: keep one copy
    const byId = new Map(
      [...(open.data ?? []), ...(justDone.data ?? [])].map((task) => [
        task.id,
        task,
      ]),
    );
    return [...byId.values()]
      .filter((task) => !isDone(task) || isRecentlyDone(task))
      .sort((a, b) =>
        String(a.due_date ?? "").localeCompare(String(b.due_date ?? "")),
      );
  }, [open.data, justDone.data]);

  const overdueTasks = useMemo(
    () =>
      ongoingTasks?.filter((task) => {
        return isOverdue(task.due_date);
      }) || [],
    [ongoingTasks],
  );

  const dueTodayTasks = useMemo(
    () =>
      ongoingTasks?.filter((task) => {
        return isDueToday(task.due_date);
      }) || [],
    [ongoingTasks],
  );

  const dueTomorrowTasks = useMemo(
    () => ongoingTasks?.filter((task) => isDueTomorrow(task.due_date)) || [],
    [ongoingTasks],
  );

  const dueThisWeekTasks = useMemo(
    () => ongoingTasks?.filter((task) => isDueThisWeek(task.due_date)) || [],
    [ongoingTasks],
  );

  const dueLaterTasks = useMemo(
    () => ongoingTasks?.filter((task) => isDueLater(task.due_date)) || [],
    [ongoingTasks],
  );

  const oneSecondHasPassed = useTimeout(1000);

  if (isPending && oneSecondHasPassed) {
    return pendingPlaceholder ?? null;
  }

  if (isPending) {
    return null;
  }

  // without the open tasks, or with nothing to show, a failure is not "no task"
  const failed = [open, justDone].filter((list) => list.isLoadingError);
  if (open.isLoadingError || (failed.length && !ongoingTasks.length)) {
    return (
      <LoadError
        onRetry={() => failed.forEach((list) => void list.refetch())}
      />
    );
  }

  if (!ongoingTasks.length) {
    return emptyPlaceholder ?? null;
  }

  return (
    <div className="flex flex-col gap-4">
      {[open, justDone].map((list, position) => (
        <TruncatedListNotice
          key={position}
          shown={list.data?.length ?? 0}
          total={list.total}
        />
      ))}
      <TaskListFilter
        tasks={overdueTasks}
        title={translate("resources.tasks.filters.overdue")}
        showCandidate={showCandidate}
        isMobile={isMobile}
      />
      <TaskListFilter
        tasks={dueTodayTasks}
        title={translate("resources.tasks.filters.today")}
        showCandidate={showCandidate}
        isMobile={isMobile}
      />
      <TaskListFilter
        tasks={dueTomorrowTasks}
        title={translate("resources.tasks.filters.tomorrow")}
        showCandidate={showCandidate}
        isMobile={isMobile}
      />
      <TaskListFilter
        tasks={dueThisWeekTasks}
        title={translate("resources.tasks.filters.this_week")}
        showCandidate={showCandidate}
        isMobile={isMobile}
      />

      <TaskListFilter
        tasks={dueLaterTasks}
        title={translate("resources.tasks.filters.later")}
        showCandidate={showCandidate}
        isMobile={isMobile}
      />
    </div>
  );
};
