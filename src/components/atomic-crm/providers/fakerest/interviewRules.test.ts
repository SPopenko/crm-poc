import { describe, expect, it } from "vitest";

import type { Db } from "./dataGenerator/types";
import { createDataProvider } from "./dataProvider";

const AT = "2099-05-04T10:00:00.000Z";

const setup = async () => {
  const provider = createDataProvider({
    db: {
      configuration: [{ id: 1, config: {} }],
      staff: [],
      candidates: [{ id: 1, first_name: "Ann", nb_tasks: 0, tags: [] }],
      vacancies: [{ id: 1, status: "active", unit_id: 1, pipeline_id: 1 }],
      applications: [{ id: 1, vacancy_id: 1, candidate_id: 1, stage_id: 1 }],
      interviews: [
        { id: 1, application_id: 1, status: "scheduled", scheduled_at: AT },
      ],
      tasks: [],
      tags: [],
      units: [],
    } as unknown as Db,
    latency: 0,
    silent: true,
    authProvider: { getIdentity: async () => ({ id: 1 }) },
  });
  await provider.create("tasks", {
    data: {
      candidate_id: 1,
      application_id: 1,
      interview_id: 1,
      type: "interview",
      due_date: AT,
    },
  });
  const openTasks = async () =>
    (await provider.getOne("candidates", { id: 1 })).data.nb_tasks;
  const update = async (data: Record<string, unknown>) => {
    const { data: previousData } = await provider.getOne("interviews", {
      id: 1,
    });
    await provider.update("interviews", { id: 1, data, previousData });
  };
  return { provider, openTasks, update };
};

describe("open task count of the demo provider", () => {
  it("drops when an interview is cancelled", async () => {
    const { openTasks, update } = await setup();

    await update({ status: "cancelled" });

    expect(await openTasks()).toBe(0);
  });

  it("stays when an interview is moved", async () => {
    const { openTasks, update } = await setup();

    await update({ scheduled_at: "2099-06-07T12:30:00.000Z" });

    expect(await openTasks()).toBe(1);
  });

  it("drops when the edit form closes the vacancy", async () => {
    const { provider, openTasks } = await setup();
    const { data: previousData } = await provider.getOne("vacancies", {
      id: 1,
    });

    await provider.update("vacancies", {
      id: 1,
      data: { status: "cancelled" },
      previousData,
    });

    expect(await openTasks()).toBe(0);
  });
});
