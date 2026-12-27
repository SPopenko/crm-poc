import { describe, expect, it } from "vitest";

import type { Db } from "../providers/fakerest/dataGenerator/types";
import { createDataProvider } from "../providers/fakerest/dataProvider";
import { submitApplication, type ApplicationPayload } from "./applyClient";

const stage = (id: number, kind: string, position: number) => ({
  id,
  pipeline_id: 1,
  name: `${kind} ${position}`,
  kind,
  position,
});

const setup = (stages: ReturnType<typeof stage>[]) =>
  createDataProvider({
    db: {
      configuration: [{ id: 1, config: {} }],
      staff: [],
      units: [{ id: 1, name: "Unit North" }],
      vacancies: [
        {
          id: 1,
          title: "Coordinator",
          unit_id: 1,
          pipeline_id: 1,
          status: "active",
          is_public: true,
        },
      ],
      pipeline_stages: stages,
      candidates: [],
      applications: [],
      application_stage_changes: [],
    } as unknown as Db,
    latency: 0,
    silent: true,
  });

const payload = {
  vacancy_id: 1,
  full_name: "Ana López",
  date_of_birth: "1994-03-12",
  phone: "+380 50 123 4567",
  citizenship: "UA",
  country: null,
  document_number: "FX482913",
  email: null,
  consent: true,
  language: "en",
} as ApplicationPayload;

const savedRows = async (dataProvider: ReturnType<typeof setup>) => {
  const query = {
    filter: {},
    pagination: { page: 1, perPage: 10 },
    sort: { field: "id", order: "ASC" as const },
  };
  return {
    applications: (await dataProvider.getList("applications", query)).data,
    changes: (await dataProvider.getList("application_stage_changes", query))
      .data,
  };
};

describe("public application in demo mode", () => {
  it.each([
    {
      rule: "the first in_progress stage, not a lower one of another kind",
      stages: [
        stage(1, "declined", 0),
        stage(2, "in_progress", 2),
        stage(3, "in_progress", 1),
      ],
      expected: { id: 3, name: "in_progress 1" },
    },
    {
      rule: "the first stage when none is in progress",
      stages: [stage(1, "declined", 1), stage(2, "interview", 0)],
      expected: { id: 2, name: "interview 0" },
    },
  ])("enters $rule and writes its history", async ({ stages, expected }) => {
    const dataProvider = setup(stages);

    await submitApplication(dataProvider, payload);

    const { applications, changes } = await savedRows(dataProvider);
    expect(applications).toMatchObject([{ stage_id: expected.id }]);
    expect(changes).toMatchObject([
      {
        application_id: applications[0].id,
        from_stage_id: null,
        to_stage_id: expected.id,
        to_stage_name: expected.name,
      },
    ]);
  });
});
