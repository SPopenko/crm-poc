import { afterEach, describe, expect, it } from "vitest";
import { commands } from "vitest/browser";

import { SCENARIOS, type Steps } from "../../../../../e2e/recruitingScenarios";
import { generateLetters } from "./dataGenerator/letters";
import type { Db } from "./dataGenerator/types";
import { createDataProvider } from "./dataProvider";

const [ADMIN, OWNER, OTHER] = [1, 2, 3];
const KINDS = ["in_progress", "interview", "recommended", "declined"];

const buildDb = () =>
  ({
    configuration: [{ id: 1, config: {} }],
    staff: [
      { id: ADMIN, first_name: "Ada", last_name: "A", administrator: true },
      { id: OWNER, first_name: "Olga", last_name: "O", administrator: false },
      { id: OTHER, first_name: "Rita", last_name: "R", administrator: false },
    ],
    pipelines: [{ id: 1, name: "Pipeline", is_default: true }],
    pipeline_stages: KINDS.map((kind, position) => ({
      id: position + 1,
      pipeline_id: 1,
      name: kind,
      kind,
      position,
    })),
    units: [{ id: 1, name: "Acme" }],
    candidates: ["Ann", "Bob", "Cid"].map((first_name, index) => ({
      id: index + 1,
      first_name,
      last_name: "Candidate",
      tags: [],
    })),
    vacancies: [
      {
        id: 1,
        title: "Systems technician",
        unit_id: 1,
        pipeline_id: 1,
        status: "active",
        openings: 1,
        staff_id: OWNER,
      },
    ],
    tags: [],
    tasks: [],
    candidate_notes: [],
  }) as unknown as Db;

describe("recruiting steps of the demo provider", () => {
  for (const scenario of SCENARIOS) {
    it(scenario.name, async () => {
      const db = buildDb();
      let signedIn = OWNER;
      const provider = createDataProvider({
        db,
        latency: 0,
        silent: true,
        authProvider: {
          getIdentity: async () => ({ id: signedIn }),
        },
      });
      // one database, the signed-in recruiter switched before each step
      const as = (staffId: number) =>
        new Proxy(provider as unknown as Steps, {
          get: (target, method: keyof Steps) => (params: never) => {
            signedIn = staffId;
            return (target[method] as (p: never) => unknown)(params);
          },
        });

      const observed = await scenario.run({
        owner: as(OWNER),
        other: as(OTHER),
        admin: as(ADMIN),
        vacancyId: 1,
        candidates: [1, 2, 3],
        stages: { applied: 1, interview: 2, recommended: 3, declined: 4 },
        staffIds: { owner: OWNER, other: OTHER },
        insert: async (resource, data) => {
          signedIn = OWNER;
          return (await provider.create(resource, { data })).data.id as number;
        },
        updateInterview: async (id, data) => {
          signedIn = OWNER;
          const { data: previousData } = await provider.getOne("interviews", {
            id,
          });
          return provider.update("interviews", { id, data, previousData });
        },
        unassignVacancy: async () => {
          signedIn = ADMIN;
          const { data: previousData } = await provider.getOne("vacancies", {
            id: 1,
          });
          return provider.update("vacancies", {
            id: 1,
            data: { staff_id: null },
            previousData,
          });
        },
        read: async (resource) =>
          (
            await provider.getList(resource, {
              filter: {},
              pagination: { page: 1, perPage: 100 },
              sort: { field: "id", order: "ASC" },
            })
          ).data,
        deleteLetter: async (id) => {
          await provider.delete("recommendation_letters", {
            id,
            previousData: { id },
          });
        },
      });

      expect(observed).toEqual(scenario.expected);
    });
  }
});

describe("letter dates in the demo provider", () => {
  afterEach(() => commands.setTimezone(""));

  it("numbers a 1 January decision in its own year, west of UTC", async () => {
    await commands.setTimezone("America/Los_Angeles");
    const provider = createDataProvider({
      db: {
        ...buildDb(),
        applications: [
          { id: 1, vacancy_id: 1, candidate_id: 1, stage_id: 1, index: 0 },
        ],
      } as unknown as Db,
      latency: 0,
      silent: true,
      authProvider: { getIdentity: async () => ({ id: OWNER }) },
    });

    const { letter } = await provider.issueRecommendationLetter({
      applicationId: 1,
      toStageId: 3,
      decisionDate: "2031-01-01",
      body: "Recommended",
      numberFormat: "RL-[year]-[sequence]",
    });

    expect(letter.letter_number).toBe("RL-2031-0001");
  });

  it("gives demo letters the year of their decision date", async () => {
    await commands.setTimezone("America/Los_Angeles");

    const [letter] = generateLetters({
      pipeline_stages: [{ id: 3, kind: "recommended" }],
      vacancies: [],
      applications: [
        { id: 1, stage_id: 3, stage_entered_at: "2031-01-01T02:00:00.000Z" },
      ],
    } as unknown as Db);

    expect(letter.decision_date).toBe("2031-01-01");
    expect(letter.letter_number).toBe("RL-2031-0001");
  });
});
