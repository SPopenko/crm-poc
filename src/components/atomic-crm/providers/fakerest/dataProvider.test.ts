import { describe, expect, it } from "vitest";

import type { Db } from "./dataGenerator/types";
import { createDataProvider } from "./dataProvider";

describe("fakerest dataProvider", () => {
  it("removes a deleted tag from contacts without touching other fields", async () => {
    const lastSeen = "2020-01-01T00:00:00.000Z";
    const dataProvider = createDataProvider({
      db: {
        tags: [
          { id: 1, name: "vip", color: "#fff" },
          { id: 2, name: "lead", color: "#000" },
        ],
        contacts: [
          { id: 1, first_name: "Ann", tags: [1, 2], last_seen: lastSeen },
          { id: 2, first_name: "Bob", tags: [2], last_seen: lastSeen },
        ],
      } as unknown as Db,
      latency: 0,
      silent: true,
    });

    await dataProvider.delete("tags", { id: 1 });

    const { data: contacts } = await dataProvider.getMany("contacts", {
      ids: [1, 2],
    });
    expect(contacts.map((c) => c.tags)).toEqual([[2], [2]]);
    expect(contacts.map((c) => c.last_seen)).toEqual([lastSeen, lastSeen]);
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

  it("ignores unknown ids when getting many contacts", async () => {
    const dataProvider = createDataProvider({
      db: { contacts: [{ id: 2, first_name: "Ann" }] } as unknown as Db,
      latency: 0,
      silent: true,
    });

    const { data: contacts } = await dataProvider.getMany("contacts", {
      ids: [1, 2],
    });

    expect(contacts.map((contact) => contact.id)).toEqual([2]);
  });

  it("lists a task created in the app before older ones in the global search", async () => {
    const dataProvider = createDataProvider({
      db: {
        companies: [],
        contacts: [{ id: 1, first_name: "Ann", nb_tasks: 1 }],
        jobs: [],
        contact_notes: [],
        tasks: [
          {
            id: 1,
            contact_id: 1,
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
      data: { contact_id: 1, text: "Call again", done_date: null },
    });
    const results = await dataProvider.globalSearch("call", ["tasks"], 10);

    expect(results.map((result) => result.title)).toEqual([
      "Call again",
      "Call back",
    ]);
  });

  it("finds an old contact in the global search despite many newer notes mentioning them", async () => {
    const dataProvider = createDataProvider({
      db: {
        companies: [],
        contacts: [
          {
            id: 1,
            first_name: "Marc",
            last_name: "Durand",
            first_seen: "2021-03-01T00:00:00.000Z",
          },
        ],
        jobs: [],
        tasks: [],
        contact_notes: Array.from({ length: 20 }, (_, index) => ({
          id: index + 1,
          contact_id: 1,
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
      ["contacts", "contact_notes"],
      10,
    );

    expect(
      results.filter((result) => result.resource === "contacts"),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.resource === "contact_notes"),
    ).toHaveLength(10);
  });

  it("lists contacts named like the query before contacts whose background mentions it", async () => {
    const dataProvider = createDataProvider({
      db: {
        companies: [],
        contacts: [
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
        jobs: [],
        tasks: [],
        contact_notes: [],
      } as unknown as Db,
      latency: 0,
      silent: true,
    });

    const results = await dataProvider.globalSearch(
      "john doe",
      ["contacts"],
      10,
    );

    expect(results.map((result) => result.title)).toEqual([
      "John Doe",
      "Alice Martin",
    ]);
  });

  it("finds a job in the global search by any of its skills", async () => {
    const dataProvider = createDataProvider({
      db: {
        companies: [],
        contacts: [],
        jobs: [
          {
            id: 1,
            title: "Senior designer",
            skills: ["copywriting", "design"],
            location: "Paris",
          },
          { id: 2, title: "Design lead", description: "No skills" },
        ],
        tasks: [],
        contact_notes: [],
      } as unknown as Db,
      latency: 0,
      silent: true,
    });

    const copyResults = await dataProvider.globalSearch("copy", ["jobs"], 10);
    const designResults = await dataProvider.globalSearch(
      "design",
      ["jobs"],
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
});
