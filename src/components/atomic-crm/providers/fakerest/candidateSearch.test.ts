import type { GetListParams } from "ra-core";
import { describe, expect, it } from "vitest";

import {
  CITIZENSHIP_FILTERS,
  LOCATION_FILTER,
  availabilityFilter,
  toSkillsFilterValue,
} from "../../candidates/CandidateListFilterValues";
import type { Application, Candidate } from "../../types";
import type { CandidateListRecord } from "../commons/candidateSearch";
import type { Db } from "./dataGenerator/types";
import { createDataProvider } from "./dataProvider";

const APPLIED = 1;
const RECOMMENDED = 2;
const TODAY = new Date("2026-12-06T12:00:00Z");

const candidate = (overrides: Partial<Candidate>) => ({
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
    staff: [
      { id: 7, first_name: "Rita", last_name: "Recruiter" },
      { id: 8, first_name: "Sam", last_name: "Sourcer" },
    ],
    pipelines: [{ id: 1, name: "Recruitment pipeline", is_default: true }],
    pipeline_stages: [
      {
        id: APPLIED,
        pipeline_id: 1,
        name: "Applied",
        kind: "in_progress",
        position: 0,
      },
      {
        id: RECOMMENDED,
        pipeline_id: 1,
        name: "Recommended",
        kind: "recommended",
        position: 1,
      },
    ],
    units: [{ id: 1, name: "Acme" }],
    candidates: [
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
        staff_id: 7,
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
    ],
    vacancies: [
      {
        id: 1,
        title: "Backend engineer",
        unit_id: 1,
        pipeline_id: 1,
        status: "active",
        openings: 1,
        staff_id: 7,
      },
      {
        id: 2,
        title: "Data engineer",
        unit_id: 1,
        pipeline_id: 1,
        status: "active",
        openings: 1,
        staff_id: 7,
      },
    ],
    applications: [
      { id: 1, vacancy_id: 1, candidate_id: 1, stage_id: APPLIED, index: 0 },
      {
        id: 2,
        vacancy_id: 2,
        candidate_id: 3,
        stage_id: RECOMMENDED,
        index: 0,
      },
    ],
    application_stage_changes: [],
    interviews: [],
    candidate_notes: [
      {
        id: 1,
        candidate_id: 4,
        text: "Great call, he mentored a team on terraform migrations",
        date: "2026-11-01T10:00:00Z",
        staff_id: 7,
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
  const { data } = await dataProvider.getList<CandidateListRecord>(
    "candidates",
    {
      filter,
      pagination: { page: 1, perPage: 50 },
      sort: { field: "id", order: "ASC" },
    },
  );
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
      [LOCATION_FILTER]: "uk",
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
    // a recommended application is not an active one
    const inPipeline = await listCandidates(dataProvider, {
      "active_applications@gt": 0,
    });
    const notInPipeline = await listCandidates(dataProvider, {
      "active_applications@eq": 0,
    });

    expect(ids(linkedin)).toEqual([1, 3]);
    expect(ids(inPipeline)).toEqual([1]);
    expect(ids(notInPipeline)).toEqual([2, 3, 4]);
  });

  it("combines filters with the search", async () => {
    const dataProvider = setup();

    const results = await listCandidates(dataProvider, {
      search: "react",
      [LOCATION_FILTER]: "berlin",
    });

    expect(ids(results)).toEqual([2]);
  });
});

describe("bulk add to vacancy", () => {
  it("puts every selected candidate in the vacancy's entry stage", async () => {
    const dataProvider = setup();

    const { added, skippedCandidateIds } =
      await dataProvider.addCandidatesToVacancy({
        vacancyId: 2,
        candidateIds: [1, 2, 4],
      });

    expect(added).toHaveLength(3);
    expect(skippedCandidateIds).toEqual([]);
    const { data } = await dataProvider.getList<Application>("applications", {
      filter: { vacancy_id: 2 },
      pagination: { page: 1, perPage: 50 },
      sort: { field: "candidate_id", order: "ASC" },
    });
    expect(
      data
        .filter(({ candidate_id }) => [1, 2, 4].includes(Number(candidate_id)))
        .map(({ stage_id }) => stage_id),
    ).toEqual([APPLIED, APPLIED, APPLIED]);
  });
});

describe("merging duplicate candidates", () => {
  it("keeps the merged-away ID as an alias that finds the survivor in search", async () => {
    const dataProvider = setup();

    await dataProvider.mergeCandidates(3, 1);

    const found = await listCandidates(dataProvider, { search: "UA-104201-c" });
    expect(ids(found)).toEqual([1]);
  });

  it("keeps both candidates' applications and skills on the survivor", async () => {
    const dataProvider = setup();

    await dataProvider.mergeCandidates(3, 1);

    const { data } = await dataProvider.getList<Application>("applications", {
      filter: { candidate_id: 1 },
      pagination: { page: 1, perPage: 50 },
      sort: { field: "vacancy_id", order: "ASC" },
    });
    expect(data.map(({ vacancy_id }) => vacancy_id)).toEqual([1, 2]);
    const { data: survivor } = await dataProvider.getOne<Candidate>(
      "candidates",
      {
        id: 1,
      },
    );
    expect(survivor.skills).toEqual(["React", "TypeScript", "Python"]);
  });
});

describe("candidate edits", () => {
  it("logs each changed field, and a recruiter change as an assignment", async () => {
    const dataProvider = setup();
    const { data: previousData } = await dataProvider.getOne<Candidate>(
      "candidates",
      { id: 1 },
    );

    await dataProvider.update("candidates", {
      id: 1,
      data: { ...previousData, last_name: "Adamson", staff_id: 8 },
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
      { field: "staff_id", action: "assign", old_value: 7, new_value: 8 },
    ]);
  });
});

describe("candidates by city and civilian job", () => {
  const withCities = () => {
    const db = buildDb();
    db.candidates.push(
      candidate({
        id: 5,
        first_name: "Eve",
        last_name: "East",
        city: "New York",
        civilian_job: "Welder",
      }) as unknown as Candidate,
      candidate({
        id: 6,
        first_name: "Finn",
        last_name: "Frost",
        city: "York",
        location: "New England",
      }) as unknown as Candidate,
      candidate({
        id: 7,
        first_name: "Gail",
        last_name: "Gray",
        city: "Poznan",
      }) as unknown as Candidate,
      candidate({
        id: 8,
        first_name: "Hugo",
        last_name: "Hill",
      }) as unknown as Candidate,
    );
    return createDataProvider({ db, latency: 0, silent: true });
  };

  it.each([
    ["a city alone", "poznan", [7]],
    ["a location alone", "berlin", [2]],
    ["a two-word city", "new york", [5, 6]],
  ])("the Location filter matches %s", async (_, value, expected) => {
    const results = await listCandidates(withCities(), {
      [LOCATION_FILTER]: value,
    });

    expect(ids(results)).toEqual(expected);
  });

  it("the Location filter leaves out candidates with no city or location", async () => {
    const results = await listCandidates(withCities(), {
      [LOCATION_FILTER]: "london",
    });

    expect(ids(results)).toEqual([1, 3]);
  });

  it.each(["welder", "new york"])(
    "the list search finds a candidate by %s",
    async (search) => {
      const results = await listCandidates(withCities(), { search });

      expect(ids(results)).toContain(5);
    },
  );

  it.each(["welder", "new york"])(
    "the header search finds a candidate by %s",
    async (query) => {
      const results = await withCities().globalSearch(
        query,
        ["candidates"],
        10,
      );

      expect(results.map(({ record_id }) => record_id)).toContain(5);
    },
  );
});

describe("search with many matches", () => {
  const withMany = () => {
    const db = buildDb();
    db.candidates = Array.from(
      { length: 250 },
      (_, index) =>
        candidate({
          id: index + 1,
          first_name: "Nurse",
          last_name: `Number${index + 1}`,
          // the last ones, which a capped search would drop
          tags: index >= 220 ? [1] : [],
        }) as unknown as Candidate,
    );
    return createDataProvider({ db, latency: 0, silent: true });
  };

  it.each([
    ["every match", {}, 250],
    ["every match with the tag", { "tags@cs": "{1}" }, 30],
  ])("counts %s", async (_, filter, expected) => {
    const { total } = await withMany().getList("candidates", {
      filter: { search: "nurse", ...filter },
      pagination: { page: 1, perPage: 10 },
      sort: { field: "id", order: "ASC" },
    });

    expect(total).toBe(expected);
  });
});
