import type { DataProvider } from "ra-core";
import { describe, expect, it, vi } from "vitest";

import { fetchRecordsWithCache } from "./fetchRecordsWithCache";

type Unit = { id: number; name: string };

const makeDataProvider = (records: Unit[]) => {
  let nextId = 100;
  return {
    getList: vi.fn(async (_resource, { filter, pagination, sort }) => {
      const names = filter["name@in"]
        .slice(1, -1)
        .split(",")
        .map((name: string) => name.slice(1, -1));
      const matches = records
        .filter((record) => names.includes(record.name))
        .sort((a, b) => (sort.order === "ASC" ? a.id - b.id : b.id - a.id));
      const start = (pagination.page - 1) * pagination.perPage;
      return {
        data: matches.slice(start, start + pagination.perPage),
        total: matches.length,
      };
    }),
    create: vi.fn(async (_resource, { data }) => ({
      data: { id: nextId++, ...data },
    })),
  } as unknown as DataProvider;
};

describe("fetchRecordsWithCache", () => {
  it("escapes quotes and backslashes in names without changing cached records", async () => {
    const units = [
      { id: 1, name: 'Acme "Research"' },
      { id: 2, name: "Back\\slash" },
      { id: 3, name: 'Mixed\\"Name' },
      { id: 4, name: "Comma, (Inc.)" },
    ];
    const dataProvider = {
      getList: vi.fn().mockResolvedValue({ data: units }),
      create: vi.fn(),
    } as unknown as DataProvider;
    const cache = new Map<string, Unit>();

    const records = await fetchRecordsWithCache<Unit>(
      "units",
      cache,
      units.map(({ name }) => name),
      (name) => ({ name }),
      dataProvider,
    );

    expect(dataProvider.getList).toHaveBeenCalledWith("units", {
      filter: {
        "name@in": String.raw`("Acme \"Research\"","Back\\slash","Mixed\\\"Name","Comma, (Inc.)")`,
      },
      pagination: { page: 1, perPage: 4 },
      sort: { field: "id", order: "ASC" },
    });
    expect(dataProvider.create).not.toHaveBeenCalled();
    expect([...records.values()]).toEqual(units);
    expect([...cache.keys()]).toEqual(units.map(({ name }) => name));
  });

  it("finds existing records when another name has duplicates", async () => {
    const dataProvider = makeDataProvider([
      { id: 1, name: "Acme" },
      { id: 2, name: "Acme" },
      { id: 3, name: "Beta" },
    ]);

    const records = await fetchRecordsWithCache<Unit>(
      "units",
      new Map(),
      ["Acme", "Beta"],
      (name) => ({ name }),
      dataProvider,
    );

    expect(dataProvider.create).not.toHaveBeenCalled();
    expect(records.get("Acme")?.id).toBe(1);
    expect(records.get("Beta")?.id).toBe(3);
  });
});
