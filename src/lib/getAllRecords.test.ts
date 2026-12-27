import type { DataProvider, GetListParams } from "ra-core";

import { getAllRecords, sortRecords } from "./getAllRecords";

describe("getAllRecords", () => {
  it("returns every record when there are more than one request can hold", async () => {
    // Arrange
    const all = Array.from({ length: 2300 }, (_, index) => ({ id: index + 1 }));
    const dataProvider = {
      getList: async (_: string, { pagination }: GetListParams) => {
        const { page, perPage } = pagination!;
        return {
          data: all.slice((page - 1) * perPage, page * perPage),
          total: all.length,
        };
      },
    } as unknown as DataProvider;

    // Act
    const records = await getAllRecords(dataProvider, "candidates", {});

    // Assert
    expect(records).toEqual(all);
  });
});

describe("sortRecords", () => {
  const records = [
    { id: 1, last_seen: "2026-01-02T00:00:00Z" },
    { id: 2, last_seen: null },
    { id: 3, last_seen: "2026-03-01T00:00:00Z" },
  ];

  it("puts the newest first and empty values last", () => {
    const sorted = sortRecords(records, { field: "last_seen", order: "DESC" });

    expect(sorted.map((record) => record.id)).toEqual([3, 1, 2]);
  });

  it("keeps empty values last in ascending order", () => {
    const sorted = sortRecords(records, { field: "last_seen", order: "ASC" });

    expect(sorted.map((record) => record.id)).toEqual([1, 3, 2]);
  });
});
