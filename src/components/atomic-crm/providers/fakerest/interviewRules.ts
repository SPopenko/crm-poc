import type { DataProvider, Identifier, RaRecord } from "ra-core";

import type { Candidate, Interview, Task } from "../../types";

const MAX_ROWS = 10_000;

/**
 * What the interview triggers do in Supabase (supabase/schemas/04_triggers.sql),
 * for the recruiting steps and the direct updates of the demo provider.
 * `dataProvider` must be the base one: no lifecycle callbacks run for these
 * writes, so the candidate's open task count is kept here.
 */
export const createInterviewRules = ({
  dataProvider,
  now = () => new Date(),
}: {
  dataProvider: DataProvider;
  now?: () => Date;
}) => {
  const getAll = async <T extends RaRecord>(
    resource: string,
    filter: Record<string, unknown>,
  ) =>
    (
      await dataProvider.getList<T>(resource, {
        filter,
        pagination: { page: 1, perPage: MAX_ROWS },
        sort: { field: "id", order: "ASC" },
      })
    ).data;

  const sameTime = (a: string | null | undefined, b: string) =>
    a != null && new Date(a).getTime() === new Date(b).getTime();

  /** The linked tasks, or those of an interview scheduled before the link */
  const findTasks = async (interview: Interview) => {
    const linked = await getAll<Task>("tasks", { interview_id: interview.id });
    if (linked.length > 0) return linked;
    const tasks = await getAll<Task>("tasks", {
      application_id: interview.application_id,
      type: "interview",
    });
    return tasks.filter(
      (task) =>
        task.interview_id == null &&
        sameTime(task.due_date, interview.scheduled_at),
    );
  };

  const removeFromOpenTasks = async (candidateId: Identifier) => {
    const { data: candidate } = await dataProvider.getOne<Candidate>(
      "candidates",
      { id: candidateId },
    );
    await dataProvider.update("candidates", {
      id: candidateId,
      data: { nb_tasks: (candidate.nb_tasks ?? 0) - 1 },
      previousData: candidate,
    });
  };

  /** Moves or closes the open task of an interview that changes */
  const followInterview = async (previous: Interview, next: Interview) => {
    const cancelled =
      next.status === "cancelled" && previous.status !== "cancelled";
    const moved = !sameTime(previous.scheduled_at, next.scheduled_at);
    if (!cancelled && !moved) return;
    const open = (await findTasks(previous)).filter((task) => !task.done_date);
    for (const task of open) {
      await dataProvider.update<Task>("tasks", {
        id: task.id,
        data: {
          ...(moved ? { due_date: next.scheduled_at } : {}),
          ...(cancelled ? { done_date: now().toISOString() } : {}),
        },
        previousData: task,
      });
      if (cancelled) await removeFromOpenTasks(task.candidate_id);
    }
  };

  /** A declined application or a closed vacancy has no interview left to hold */
  const cancelFutureInterviews = async (applicationIds: Identifier[]) => {
    const ids = new Set(applicationIds.map(String));
    const scheduled = await getAll<Interview>("interviews", {
      status: "scheduled",
    });
    const future = scheduled.filter(
      (interview) =>
        ids.has(String(interview.application_id)) &&
        new Date(interview.scheduled_at) > now(),
    );
    for (const interview of future) {
      const cancelled: Interview = { ...interview, status: "cancelled" };
      await dataProvider.update<Interview>("interviews", {
        id: interview.id,
        data: cancelled,
        previousData: interview,
      });
      await followInterview(interview, cancelled);
    }
  };

  return { followInterview, cancelFutureInterviews };
};
