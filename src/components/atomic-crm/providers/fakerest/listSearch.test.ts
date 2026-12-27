import { describe, expect, it } from "vitest";

import type { Db } from "./dataGenerator/types";
import { createDataProvider } from "./dataProvider";

const setup = () =>
  createDataProvider({
    db: {
      staff: [
        { id: 1, first_name: "Mary", last_name: "Stone" },
        { id: 2, first_name: "Mary", last_name: "Field" },
      ],
      units: [
        { id: 1, name: "North depot", city: "York" },
        { id: 2, name: "North yard", city: "Leeds" },
        { id: 3, name: "South depot", city: "York" },
      ],
      vacancies: [
        { id: 1, title: "Senior driver", unit_id: 1, opened_at: "2026-01-01" },
        { id: 2, title: "Senior cook", unit_id: 1, opened_at: "2026-01-01" },
        { id: 3, title: "Driver", unit_id: 2, opened_at: "2026-01-01" },
        {
          id: 4,
          title: "Driver",
          skills: ["senior"],
          unit_id: 2,
          opened_at: "2026-01-01",
        },
      ],
      candidates: [],
    } as unknown as Db,
    latency: 0,
    silent: true,
  });

const search = async (resource: string, q: string, perPage = 25) => {
  const { data, total } = await setup().getList(resource, {
    filter: { q },
    pagination: { page: 1, perPage },
    sort: { field: "id", order: "ASC" },
  });
  return { ids: data.map(({ id }) => id), total };
};

describe("demo list search with several words", () => {
  it.each([
    ["vacancies_summary", "Senior driver", [1, 4]],
    ["units", "north york", [1]],
    ["staff", "mary stone", [1]],
  ])("returns only %s records with both words", async (resource, q, ids) => {
    expect(await search(resource, q)).toEqual({ ids, total: ids.length });
  });

  it.each(["senior,driver", ' (senior) "driver" ', "senior\\driver"])(
    "splits %s into words like Supabase does",
    async (q) => {
      expect(await search("vacancies_summary", q)).toEqual({
        ids: [1, 4],
        total: 2,
      });
    },
  );

  it("adds no condition when q only holds punctuation", async () => {
    expect((await search("units", " ,() ")).total).toBe(3);
  });

  it("keeps the ids another filter already narrowed to", async () => {
    const { data } = await setup().getList("vacancies", {
      filter: { q: "senior driver", "id@in": "(2,4)" },
      pagination: { page: 1, perPage: 25 },
      sort: { field: "id", order: "ASC" },
    });

    expect(data.map(({ id }) => id)).toEqual([4]);
  });

  it("counts every match when the page holds fewer", async () => {
    expect(await search("vacancies_summary", "  senior   driver ", 1)).toEqual({
      ids: [1],
      total: 2,
    });
  });

  it("returns nothing when no record has both words", async () => {
    expect(await search("units", "north london")).toEqual({
      ids: [],
      total: 0,
    });
  });
});
