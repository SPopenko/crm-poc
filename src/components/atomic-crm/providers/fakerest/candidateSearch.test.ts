import type { GetListParams } from "ra-core";
import { describe, expect, it } from "vitest";

import {
  CITIZENSHIP_FILTERS,
  PIPELINE_FILTERS,
  availabilityFilter,
  toSkillsFilterValue,
} from "../../contacts/ContactListFilterValues";
import type { Application, Contact } from "../../types";
import type { CandidateListRecord } from "../commons/candidateSearch";
import type { Db } from "./dataGenerator/types";
import { createDataProvider } from "./dataProvider";

const SOURCED = 1;
const PLACED = 2;
const TODAY = new Date("2026-12-06T12:00:00Z");

const candidate = (overrides: Partial<Contact>) => ({
  contact_type: "candidate",
  status: "new",
  tags: [],
  skills: [],
  email_jsonb: [],
  phone_jsonb: [],
  ...overrides,
});

const buildDb = () =>
  ({
    configuration: [{ id: 1, config: {} }],
    sales: [
      { id: 7, first_name: "Rita", last_name: "Recruiter" },
      { id: 8, first_name: "Sam", last_name: "Sourcer" },
    ],
    pipelines: [{ id: 1, name: "Agency", is_default: true }],
    pipeline_stages: [
      {
        id: SOURCED,
        pipeline_id: 1,
        name: "Sourced",
        kind: "active",
        position: 0,
      },
      {
        id: PLACED,
        pipeline_id: 1,
        name: "Placed",
        kind: "placed",
        position: 1,
      },
    ],
    job_types: [],
    companies: [{ id: 1, name: "Acme" }],
    contacts: [
      candidate({
        id: 1,
        first_name: "Alice",
        last_name: "Adams",
        title: "Frontend engineer",
        location: "London, UK",
        skills: ["React", "TypeScript"],
        source: "linkedin",
        available_from: "2026-12-01",
        citizenship: "UA",
        candidate_code: "UA-104552-c",
        sales_id: 7,
        resume_text: "Built a kubernetes operator for payments",
      }),
      candidate({
        id: 2,
        first_name: "Bruno",
        last_name: "Berg",
        location: "Berlin, Germany",
        skills: ["React", "Node.js"],
        source: "referral",
        available_from: "2027-01-20",
        citizenship: "PL",
        candidate_code: "FN-000318-L",
      }),
      candidate({
        id: 3,
        first_name: "Chloe",
        last_name: "Chen",
        location: "London, UK",
        citizenship: "UA",
        candidate_code: "UA-104201-c",
        skills: ["Python"],
        source: "linkedin",
        available_from: "2027-02-25",
      }),
      candidate({
        id: 4,
        first_name: "Dan",
        last_name: "Doe",
        location: "Manchester, UK",
        citizenship: "UA",
        candidate_code: "UA-104417-c",
        skills: ["Go"],
      }),
      {
        id: 5,
        first_name: "Harriet",
        last_name: "Hiring",
        contact_type: "client_contact",
        location: "London, UK",
        skills: ["React"],
        tags: [],
        company_id: 1,
      },
    ],
    jobs: [
      {
        id: 1,
        title: "Backend engineer",
        company_id: 1,
        pipeline_id: 1,
        status: "active",
        openings: 1,
        sales_id: 7,
      },
      {
        id: 2,
        title: "Data engineer",
        company_id: 1,
        pipeline_id: 1,
        status: "active",
        openings: 1,
        sales_id: 7,
      },
    ],
    applications: [
      { id: 1, job_id: 1, contact_id: 1, stage_id: SOURCED, index: 0 },
      { id: 2, job_id: 2, contact_id: 3, stage_id: PLACED, index: 0 },
    ],
    application_stage_changes: [],
    interviews: [],
    offers: [],
    placements: [],
    contact_notes: [
      {
        id: 1,
        contact_id: 4,
        text: "Great call, he mentored a team on terraform migrations",
        date: "2026-11-01T10:00:00Z",
        sales_id: 7,
      },
    ],
    tasks: [],
    tags: [],
    audit_log: [],
    candidate_id_aliases: [],
  }) as unknown as Db;

const setup = () =>
  createDataProvider({ db: buildDb(), latency: 0, silent: true });

/** The candidates list query: only candidates, plus the given filters */
const listCandidates = async (
  dataProvider: ReturnType<typeof setup>,
  filter: GetListParams["filter"],
) => {
  const { data } = await dataProvider.getList<CandidateListRecord>("contacts", {
    filter: { contact_type: "candidate", ...filter },
    pagination: { page: 1, perPage: 50 },
    sort: { field: "id", order: "ASC" },
  });
  return data;
};

const ids = (records: { id: unknown }[]) => records.map(({ id }) => id);

describe("candidates list search", () => {
  it("finds candidates with every search word in their skills and location", async () => {
    const dataProvider = setup();

    const results = await listCandidates(dataProvider, {
      search: "react london",
    });

    expect(ids(results)).toEqual([1]);
  });

  it("finds a candidate by a word only present in their resume text", async () => {
    const dataProvider = setup();

    const results = await listCandidates(dataProvider, { search: "kubern" });

    expect(ids(results)).toEqual([1]);
  });

  it("finds a candidate through a note, with the matching excerpt", async () => {
    const dataProvider = setup();

    const [result, ...others] = await listCandidates(dataProvider, {
      search: "terraform",
    });

    expect(others).toEqual([]);
    expect(result.id).toBe(4);
    expect(result.search_snippet).toContain("terraform migrations");
  });

  it("returns nothing, without failing, when no record matches", async () => {
    const dataProvider = setup();

    const results = await listCandidates(dataProvider, { search: "cobol" });

    expect(results).toEqual([]);
  });

  it("never lists hiring managers, even when they match", async () => {
    const dataProvider = setup();

    const results = await listCandidates(dataProvider, { search: "harriet" });

    expect(results).toEqual([]);
  });
});

describe("candidates list filters", () => {
  it("requires every selected skill", async () => {
    const dataProvider = setup();

    const react = await listCandidates(dataProvider, {
      "skills@cs": toSkillsFilterValue(["React"]),
    });
    const reactAndNode = await listCandidates(dataProvider, {
      "skills@cs": toSkillsFilterValue(["React", "Node.js"]),
    });

    expect(ids(react)).toEqual([1, 2]);
    expect(ids(reactAndNode)).toEqual([2]);
  });

  it("matches part of the location, ignoring case", async () => {
    const dataProvider = setup();

    const results = await listCandidates(dataProvider, {
      "location@ilike": "uk",
    });

    expect(ids(results)).toEqual([1, 3, 4]);
  });

  it("splits candidates into Ukrainian and foreign citizens", async () => {
    const dataProvider = setup();

    const ukrainian = await listCandidates(
      dataProvider,
      CITIZENSHIP_FILTERS.ukrainian,
    );
    const foreign = await listCandidates(
      dataProvider,
      CITIZENSHIP_FILTERS.foreign,
    );

    expect(ids(ukrainian)).toEqual([1, 3, 4]);
    expect(ids(foreign)).toEqual([2]);
  });

  it("finds a candidate by the full or partial ID typed in the search box", async () => {
    const dataProvider = setup();

    const full = await listCandidates(dataProvider, { search: "FN-000318-L" });
    const partial = await listCandidates(dataProvider, { search: "ua-1045" });

    expect(ids(full)).toEqual([2]);
    expect(ids(partial)).toEqual([1]);
  });

  it("narrows by availability window", async () => {
    const dataProvider = setup();

    const now = await listCandidates(
      dataProvider,
      availabilityFilter(0, TODAY),
    );
    const within90 = await listCandidates(
      dataProvider,
      availabilityFilter(90, TODAY),
    );

    expect(ids(now)).toEqual([1]);
    expect(ids(within90)).toEqual([1, 2, 3]);
  });

  it("narrows by source and by pipeline presence", async () => {
    const dataProvider = setup();

    const linkedin = await listCandidates(dataProvider, { source: "linkedin" });
    // a placed application is not an active one
    const inPipeline = await listCandidates(dataProvider, PIPELINE_FILTERS.in);
    const notInPipeline = await listCandidates(
      dataProvider,
      PIPELINE_FILTERS.out,
    );

    expect(ids(linkedin)).toEqual([1, 3]);
    expect(ids(inPipeline)).toEqual([1]);
    expect(ids(notInPipeline)).toEqual([2, 3, 4]);
  });

  it("combines filters with the search", async () => {
    const dataProvider = setup();

    const results = await listCandidates(dataProvider, {
      search: "react",
      "location@ilike": "berlin",
    });

    expect(ids(results)).toEqual([2]);
  });
});

describe("bulk add to job", () => {
  it("puts every selected candidate in the job's entry stage", async () => {
    const dataProvider = setup();

    const { added, skippedContactIds } = await dataProvider.addCandidatesToJob({
      jobId: 2,
      contactIds: [1, 2, 4],
    });

    expect(added).toHaveLength(3);
    expect(skippedContactIds).toEqual([]);
    const { data } = await dataProvider.getList<Application>("applications", {
      filter: { job_id: 2 },
      pagination: { page: 1, perPage: 50 },
      sort: { field: "contact_id", order: "ASC" },
    });
    expect(
      data
        .filter(({ contact_id }) => [1, 2, 4].includes(Number(contact_id)))
        .map(({ stage_id }) => stage_id),
    ).toEqual([SOURCED, SOURCED, SOURCED]);
  });
});

describe("merging duplicate candidates", () => {
  it("keeps the merged-away ID as an alias that finds the survivor in search", async () => {
    const dataProvider = setup();

    await dataProvider.mergeContacts(3, 1);

    const found = await listCandidates(dataProvider, { search: "UA-104201-c" });
    expect(ids(found)).toEqual([1]);
  });

  it("keeps both candidates' applications and skills on the survivor", async () => {
    const dataProvider = setup();

    await dataProvider.mergeContacts(3, 1);

    const { data } = await dataProvider.getList<Application>("applications", {
      filter: { contact_id: 1 },
      pagination: { page: 1, perPage: 50 },
      sort: { field: "job_id", order: "ASC" },
    });
    expect(data.map(({ job_id }) => job_id)).toEqual([1, 2]);
    const { data: survivor } = await dataProvider.getOne<Contact>("contacts", {
      id: 1,
    });
    expect(survivor.skills).toEqual(["React", "TypeScript", "Python"]);
  });
});

describe("candidate edits", () => {
  it("logs each changed field, and a recruiter change as an assignment", async () => {
    const dataProvider = setup();
    const { data: previousData } = await dataProvider.getOne<Contact>(
      "contacts",
      { id: 1 },
    );

    await dataProvider.update("contacts", {
      id: 1,
      data: { ...previousData, last_name: "Adamson", sales_id: 8 },
      previousData,
    });

    const { data: log } = await dataProvider.getList("audit_log", {
      filter: {},
      pagination: { page: 1, perPage: 50 },
      sort: { field: "id", order: "ASC" },
    });
    expect(
      log.map(({ field, action, old_value, new_value }) => ({
        field,
        action,
        old_value,
        new_value,
      })),
    ).toEqual([
      {
        field: "last_name",
        action: "update",
        old_value: "Adams",
        new_value: "Adamson",
      },
      { field: "sales_id", action: "assign", old_value: 7, new_value: 8 },
    ]);
  });
});
