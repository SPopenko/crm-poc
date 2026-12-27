import { describe, expect, it } from "vitest";

import { DESKTOP_SEARCH_RESOURCES } from "../../search/searchModel";
import type { Db } from "./dataGenerator/types";
import { createDataProvider } from "./dataProvider";

const buildDb = () =>
  ({
    configuration: [{ id: 1, config: {} }],
    staff: [{ id: 7, first_name: "Rita", last_name: "Recruiter" }],
    pipelines: [],
    pipeline_stages: [],
    units: [{ id: 1, name: "North unit" }],
    candidates: [
      {
        id: 1,
        first_name: "Iryna",
        last_name: "Bondar",
        candidate_code: "UA-000123-c",
        document_number: "AB123456",
        phone_jsonb: [{ number: "+380501112233", type: "Mobile" }],
        email_jsonb: [],
        skills: [],
        tags: [],
      },
      {
        id: 2,
        first_name: "Taras",
        last_name: "Melnyk",
        candidate_code: "FN-000456-L",
        email_jsonb: [],
        phone_jsonb: [],
        skills: [],
        tags: [],
      },
    ],
    candidate_id_aliases: [
      { id: 1, alias_code: "UA-000999-c", candidate_id: 2, created_at: "" },
    ],
    vacancies: [
      {
        id: 1,
        title: "Logistics lead",
        position_code: "LOG-2041",
        unit_id: 1,
        status: "active",
        skills: [],
      },
    ],
    tasks: [],
    candidate_notes: [],
  }) as unknown as Partial<Db>;

const search = async (query: string) => {
  const dataProvider = createDataProvider({
    db: buildDb() as Db,
    latency: 0,
    silent: true,
  });
  const results = await dataProvider.globalSearch(
    query,
    DESKTOP_SEARCH_RESOURCES,
    50,
  );
  return results.map(({ resource, record_id }) => `${resource}:${record_id}`);
};

describe("global search by identifiers", () => {
  it("finds a candidate by candidate ID", async () => {
    expect(await search("UA-000123-c")).toEqual(["candidates:1"]);
  });

  it("finds a candidate by a merged candidate ID alias", async () => {
    expect(await search("UA-000999")).toEqual(["candidates:2"]);
  });

  it("finds a candidate by passport number", async () => {
    expect(await search("AB123456")).toEqual(["candidates:1"]);
  });

  it("finds a candidate by phone number", async () => {
    expect(await search("380501112233")).toEqual(["candidates:1"]);
  });

  it("finds vacancies by title and by position code, and units by name", async () => {
    expect(await search("logistics")).toEqual(["vacancies:1"]);
    expect(await search("LOG-2041")).toEqual(["vacancies:1"]);
    expect(await search("north")).toEqual(["units:1"]);
  });
});
