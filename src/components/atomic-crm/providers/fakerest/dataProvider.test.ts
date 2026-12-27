import { describe, expect, it } from "vitest";

import { ConfigurationConflictError } from "../commons/configurationRecord";
import type { Db } from "./dataGenerator/types";
import { createDataProvider } from "./dataProvider";

describe("fakerest dataProvider", () => {
  it("removes a deleted tag from candidates without touching other fields", async () => {
    const lastSeen = "2020-01-01T00:00:00.000Z";
    const dataProvider = createDataProvider({
      db: {
        tags: [
          { id: 1, name: "vip", color: "#fff" },
          { id: 2, name: "lead", color: "#000" },
        ],
        candidates: [
          { id: 1, first_name: "Ann", tags: [1, 2], last_seen: lastSeen },
          { id: 2, first_name: "Bob", tags: [2], last_seen: lastSeen },
        ],
      } as unknown as Db,
      latency: 0,
      silent: true,
    });

    await dataProvider.delete("tags", { id: 1 });

    const { data: candidates } = await dataProvider.getMany("candidates", {
      ids: [1, 2],
    });
    expect(candidates.map((c) => c.tags)).toEqual([[2], [2]]);
    expect(candidates.map((c) => c.last_seen)).toEqual([lastSeen, lastSeen]);
  });

  it("ignores unknown ids when getting many tags", async () => {
    const dataProvider = createDataProvider({
      db: { tags: [{ id: 2, name: "lead", color: "#000" }] } as unknown as Db,
      latency: 0,
      silent: true,
    });

    const { data: tags } = await dataProvider.getMany("tags", { ids: [1, 2] });

    expect(tags.map((tag) => tag.id)).toEqual([2]);
  });

  it("ignores unknown ids when getting many candidates", async () => {
    const dataProvider = createDataProvider({
      db: { candidates: [{ id: 2, first_name: "Ann" }] } as unknown as Db,
      latency: 0,
      silent: true,
    });

    const { data: candidates } = await dataProvider.getMany("candidates", {
      ids: [1, 2],
    });

    expect(candidates.map((candidate) => candidate.id)).toEqual([2]);
  });

  it("lists a task created in the app before older ones in the global search", async () => {
    const dataProvider = createDataProvider({
      db: {
        units: [],
        candidates: [{ id: 1, first_name: "Ann", nb_tasks: 1 }],
        vacancies: [],
        candidate_notes: [],
        tasks: [
          {
            id: 1,
            candidate_id: 1,
            text: "Call back",
            created_at: "2020-01-01T00:00:00.000Z",
            done_date: null,
          },
        ],
      } as unknown as Db,
      latency: 0,
      silent: true,
    });

    await dataProvider.create("tasks", {
      data: { candidate_id: 1, text: "Call again", done_date: null },
    });
    const results = await dataProvider.globalSearch("call", ["tasks"], 10);

    expect(results.map((result) => result.title)).toEqual([
      "Call again",
      "Call back",
    ]);
  });

  it("finds an old candidate in the global search despite many newer notes mentioning them", async () => {
    const dataProvider = createDataProvider({
      db: {
        units: [],
        candidates: [
          {
            id: 1,
            first_name: "Marc",
            last_name: "Durand",
            first_seen: "2021-03-01T00:00:00.000Z",
          },
        ],
        vacancies: [],
        tasks: [],
        candidate_notes: Array.from({ length: 20 }, (_, index) => ({
          id: index + 1,
          candidate_id: 1,
          text: `Called Marc about the renewal (${index})`,
          date: "2026-09-01T00:00:00.000Z",
          attachments: [],
        })),
      } as unknown as Db,
      latency: 0,
      silent: true,
    });

    const results = await dataProvider.globalSearch(
      "marc",
      ["candidates", "candidate_notes"],
      10,
    );

    expect(
      results.filter((result) => result.resource === "candidates"),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.resource === "candidate_notes"),
    ).toHaveLength(10);
  });

  it("lists candidates named like the query before candidates whose background mentions it", async () => {
    const dataProvider = createDataProvider({
      db: {
        units: [],
        candidates: [
          {
            id: 1,
            first_name: "Alice",
            last_name: "Martin",
            background: "Introduced by John Doe",
            first_seen: "2025-01-01T00:00:00.000Z",
          },
          {
            id: 2,
            first_name: "John",
            last_name: "Doe",
            first_seen: "2020-01-01T00:00:00.000Z",
          },
        ],
        vacancies: [],
        tasks: [],
        candidate_notes: [],
      } as unknown as Db,
      latency: 0,
      silent: true,
    });

    const results = await dataProvider.globalSearch(
      "john doe",
      ["candidates"],
      10,
    );

    expect(results.map((result) => result.title)).toEqual([
      "John Doe",
      "Alice Martin",
    ]);
  });

  it("finds a vacancy in the global search by any of its skills", async () => {
    const dataProvider = createDataProvider({
      db: {
        units: [],
        candidates: [],
        vacancies: [
          {
            id: 1,
            title: "Senior designer",
            skills: ["copywriting", "design"],
            location: "Paris",
          },
          { id: 2, title: "Design lead", description: "No skills" },
        ],
        tasks: [],
        candidate_notes: [],
      } as unknown as Db,
      latency: 0,
      silent: true,
    });

    const copyResults = await dataProvider.globalSearch(
      "copy",
      ["vacancies"],
      10,
    );
    const designResults = await dataProvider.globalSearch(
      "design",
      ["vacancies"],
      10,
    );

    expect(copyResults.map((result) => result.title)).toEqual([
      "Senior designer",
    ]);
    expect(designResults.map((result) => result.title).sort()).toEqual([
      "Design lead",
      "Senior designer",
    ]);
  });

  it("refuses a configuration update based on an outdated version", async () => {
    const dataProvider = createDataProvider({
      db: { configuration: [{ id: 1, config: {} }] } as unknown as Db,
      latency: 0,
      silent: true,
    });
    const { version } = await dataProvider.getConfigurationRecord();
    await dataProvider.updateConfiguration(
      { currency: "UAH" } as never,
      version,
    );

    await expect(
      dataProvider.updateConfiguration({ currency: "EUR" } as never, version),
    ).rejects.toBeInstanceOf(ConfigurationConflictError);
    expect((await dataProvider.getConfigurationRecord()).config).toEqual({
      currency: "UAH",
    });
  });
});
