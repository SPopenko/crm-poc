import type { DataProvider } from "ra-core";
import { describe, expect, it, vi } from "vitest";

import { createRetentionPurge } from "./retentionPurge";

const tables: Record<string, any[]> = {
  pipeline_stages: [
    { id: 1, kind: "in_progress" },
    { id: 2, kind: "declined" },
  ],
  vacancies: [{ id: 1, status: "active" }],
  candidates: [
    { id: 1, document_number: "A1" },
    { id: 2, document_number: "B2" },
    { id: 3, document_number: "C3" },
    { id: 4, document_number: "D4" },
  ],
  applications: [
    // declined long ago
    {
      candidate_id: 1,
      vacancy_id: 1,
      stage_id: 2,
      stage_entered_at: "2020-01-01",
    },
    // declined recently
    {
      candidate_id: 2,
      vacancy_id: 1,
      stage_id: 2,
      stage_entered_at: "2026-06-01",
    },
    // still open
    {
      candidate_id: 3,
      vacancy_id: 1,
      stage_id: 1,
      stage_entered_at: "2020-01-01",
    },
    // never applied: candidate 4
  ],
};

describe("createRetentionPurge", () => {
  const setup = () => {
    const update = vi.fn().mockResolvedValue({ data: {} });
    const dataProvider = {
      getList: async (resource: string) => ({ data: tables[resource] }),
      update,
    } as unknown as DataProvider;
    const purge = createRetentionPurge(
      dataProvider,
      () => new Date("2026-12-01"),
    );
    return { purge, update };
  };

  it("only counts on a dry run", async () => {
    const { purge, update } = setup();

    const result = await purge(true);

    expect(result).toEqual({ candidates: 1, logEntries: 0, letters: 0 });
    expect(update).not.toHaveBeenCalled();
  });

  it("erases only candidates whose last application ended over a year ago", async () => {
    const { purge, update } = setup();

    await purge(false);

    expect(update.mock.calls.map(([, params]) => params.id)).toEqual([1]);
  });
});
