import { render } from "vitest-browser-react";

import { buildCandidate, StoryWrapper } from "@/test/StoryWrapper";
import { DEFAULT_USER } from "../providers/fakerest/authProvider";
import { TasksListByDueDate } from "./TasksListByDueDate";

// March 2026: Friday 6, Saturday 7, Sunday 8
const renderOn = (day: number, filterByCandidate?: number) => {
  vi.setSystemTime(new Date(2026, 2, day, 12, 0));
  return render(
    <StoryWrapper
      data={{
        candidates: [buildCandidate({ id: 1 })],
        tasks: [
          {
            id: 1,
            candidate_id: 1,
            staff_id: DEFAULT_USER.id,
            type: "call",
            text: "Sunday follow up",
            due_date: new Date(2026, 2, 8, 15, 0).toISOString(),
            done_date: null,
          },
        ],
      }}
    >
      <TasksListByDueDate filterByCandidate={filterByCandidate} />
    </StoryWrapper>,
  );
};

describe("TasksListByDueDate", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    { day: 7, list: "of the user", candidate: undefined, group: "Tomorrow" },
    { day: 6, list: "of the user", candidate: undefined, group: "This week" },
    { day: 6, list: "of the candidate", candidate: 1, group: "This week" },
  ])(
    "lists a Sunday task once on March $day, under $group, in the tasks $list",
    async ({ day, candidate, group }) => {
      const screen = await renderOn(day, candidate);

      await expect.element(screen.getByText(group)).toBeVisible();
      await expect.element(screen.getByText(/Sunday follow up/)).toBeVisible();
      expect(screen.getByText(/Sunday follow up/).elements()).toHaveLength(1);
      for (const other of ["Tomorrow", "This week", "Later"]) {
        if (other !== group) {
          await expect
            .element(screen.getByText(other, { exact: true }))
            .not.toBeInTheDocument();
        }
      }
    },
  );
});
