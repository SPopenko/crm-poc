import type { AuthProvider, DataProvider } from "ra-core";
import { describe, expect, it, onTestFinished, vi } from "vitest";

import type {
  Application,
  ApplicationStageChange,
  CandidateNote,
  Vacancy,
} from "../../types";
import type { Db } from "./dataGenerator/types";
import { createRecruitingMethods } from "./recruitingMethods";
import { createDataProvider } from "./dataProvider";

const APPLIED = 1;
const INTERVIEW = 2;
const RECOMMENDED = 3;
const DECLINED = 4;

const buildDb = (overrides: Record<string, unknown> = {}) =>
  ({
    configuration: [{ id: 1, config: {} }],
    staff: [{ id: 7, first_name: "Rita", last_name: "Recruiter" }],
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
        id: INTERVIEW,
        pipeline_id: 1,
        name: "Interview",
        kind: "interview",
        position: 1,
      },
      {
        id: RECOMMENDED,
        pipeline_id: 1,
        name: "Recommended",
        kind: "recommended",
        position: 2,
      },
      {
        id: DECLINED,
        pipeline_id: 1,
        name: "Declined",
        kind: "declined",
        position: 3,
      },
    ],
    units: [{ id: 1, name: "Acme" }],
    candidates: [
      {
        id: 1,
        first_name: "Ann",
        last_name: "A",
        status: "actively-looking",
        tags: [],
      },
      { id: 2, first_name: "Bob", last_name: "B", status: "new", tags: [] },
      { id: 3, first_name: "Cid", last_name: "C", status: "new", tags: [] },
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
    ],
    applications: [
      { id: 1, vacancy_id: 1, candidate_id: 1, stage_id: APPLIED, index: 0 },
      { id: 2, vacancy_id: 1, candidate_id: 2, stage_id: INTERVIEW, index: 0 },
    ],
    application_stage_changes: [],
    interviews: [],
    candidate_notes: [],
    tasks: [],
    tags: [],
    ...overrides,
  }) as unknown as Db;

const setup = (overrides?: Record<string, unknown>) =>
  createDataProvider({ db: buildDb(overrides), latency: 0, silent: true });

const getApplication = async (
  dataProvider: ReturnType<typeof setup>,
  id: number,
) => (await dataProvider.getOne<Application>("applications", { id })).data;

const getHistory = async (dataProvider: ReturnType<typeof setup>) =>
  (
    await dataProvider.getList<ApplicationStageChange>(
      "application_stage_changes",
      {
        pagination: { page: 1, perPage: 100 },
        sort: { field: "id", order: "ASC" },
        filter: {},
      },
    )
  ).data;

describe("moveApplication", () => {
  it("moves the card, resets time in stage and logs the move in the history", async () => {
    const dataProvider = setup();

    await dataProvider.moveApplication({
      applicationId: 1,
      toStageId: INTERVIEW,
    });

    const application = await getApplication(dataProvider, 1);
    expect(application.stage_id).toBe(INTERVIEW);
    expect(application.stage_entered_at).toBeTruthy();
    const history = await getHistory(dataProvider);
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      application_id: 1,
      from_stage_id: APPLIED,
      to_stage_id: INTERVIEW,
      to_stage_name: "Interview",
    });
  });

  it("stamps the submission date only the first time a candidate is submitted", async () => {
    const dataProvider = setup();

    await dataProvider.moveApplication({
      applicationId: 1,
      toStageId: INTERVIEW,
    });
    const firstSubmittedAt = (await getApplication(dataProvider, 1))
      .submitted_at;
    await dataProvider.moveApplication({
      applicationId: 1,
      toStageId: APPLIED,
    });
    await dataProvider.moveApplication({
      applicationId: 1,
      toStageId: INTERVIEW,
    });

    expect(firstSubmittedAt).toBeTruthy();
    expect((await getApplication(dataProvider, 1)).submitted_at).toBe(
      firstSubmittedAt,
    );
  });

  it("submits a candidate recommended without an interview", async () => {
    const dataProvider = setup();

    await dataProvider.moveApplication({
      applicationId: 1,
      toStageId: RECOMMENDED,
    });

    expect((await getApplication(dataProvider, 1)).submitted_at).toBeTruthy();
  });

  it("does not submit a candidate declined before an interview", async () => {
    const dataProvider = setup();

    await dataProvider.moveApplication({
      applicationId: 1,
      toStageId: DECLINED,
      rejectionReason: "position-filled",
    });

    expect((await getApplication(dataProvider, 1)).submitted_at).toBeFalsy();
  });

  it("refuses to reject a candidate without a reason", async () => {
    const dataProvider = setup();

    await expect(
      dataProvider.moveApplication({ applicationId: 1, toStageId: DECLINED }),
    ).rejects.toThrow("A rejection reason is required");
    expect((await getApplication(dataProvider, 1)).stage_id).toBe(APPLIED);
  });

  it("records the rejection reason, and clears it when the candidate is brought back", async () => {
    const dataProvider = setup();

    await dataProvider.moveApplication({
      applicationId: 1,
      toStageId: DECLINED,
      rejectionReason: "salary-mismatch",
    });
    const rejected = await getApplication(dataProvider, 1);
    await dataProvider.moveApplication({
      applicationId: 1,
      toStageId: APPLIED,
    });
    const restored = await getApplication(dataProvider, 1);

    expect(rejected.rejection_reason).toBe("salary-mismatch");
    expect(rejected.rejected_at).toBeTruthy();
    expect(restored.rejection_reason).toBeNull();
    expect(restored.rejected_at).toBeNull();
  });

  it("saves the optional note on the candidate, linked to the application", async () => {
    const dataProvider = setup();

    await dataProvider.moveApplication({
      applicationId: 1,
      toStageId: INTERVIEW,
      note: { text: "Sent CV to the unit", type: "email" },
    });

    const { data: notes } = await dataProvider.getList<CandidateNote>(
      "candidate_notes",
      {
        pagination: { page: 1, perPage: 10 },
        sort: { field: "id", order: "ASC" },
        filter: {},
      },
    );
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({
      candidate_id: 1,
      application_id: 1,
      text: "Sent CV to the unit",
      type: "email",
    });
  });
});

describe("addCandidatesToVacancy", () => {
  it("adds new candidates to the first active stage and skips those already in the vacancy", async () => {
    const dataProvider = setup();

    const result = await dataProvider.addCandidatesToVacancy({
      vacancyId: 1,
      candidateIds: [1, 3],
    });

    expect(result.skippedCandidateIds).toEqual([1]);
    expect(result.added).toHaveLength(1);
    expect(result.added[0]).toMatchObject({
      candidate_id: 3,
      stage_id: APPLIED,
    });
    const history = await getHistory(dataProvider);
    expect(history).toEqual([
      expect.objectContaining({ from_stage_id: null, to_stage_id: APPLIED }),
    ]);
  });
});

describe("closeVacancyAsFilled", () => {
  it("closes the vacancy and rejects every open application as position filled", async () => {
    const dataProvider = setup({
      applications: [
        { id: 1, vacancy_id: 1, candidate_id: 1, stage_id: APPLIED, index: 0 },
        {
          id: 2,
          vacancy_id: 1,
          candidate_id: 2,
          stage_id: RECOMMENDED,
          index: 0,
        },
        {
          id: 3,
          vacancy_id: 1,
          candidate_id: 3,
          stage_id: DECLINED,
          rejection_reason: "not-qualified",
          index: 0,
        },
      ],
    });

    const result = await dataProvider.closeVacancyAsFilled({ vacancyId: 1 });

    expect(result.rejectedCount).toBe(1);
    const { data: vacancy } = await dataProvider.getOne<Vacancy>("vacancies", {
      id: 1,
    });
    expect(vacancy.status).toBe("filled");
    expect(vacancy.closed_at).toBeTruthy();
    expect(await getApplication(dataProvider, 1)).toMatchObject({
      stage_id: DECLINED,
      rejection_reason: "position-filled",
    });
    expect((await getApplication(dataProvider, 2)).stage_id).toBe(RECOMMENDED);
    expect((await getApplication(dataProvider, 3)).rejection_reason).toBe(
      "not-qualified",
    );
  });
});

describe("closeVacancyAsFilled for a vacancy", () => {
  const openApplication = {
    id: 1,
    vacancy_id: 1,
    candidate_id: 1,
    stage_id: APPLIED,
    index: 0,
  };

  it("records the local date when closed after local midnight", async () => {
    // 22:00 UTC on the 14th is 01:00 on the 15th at UTC+3
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-06-14T22:00:00Z"));
    vi.spyOn(Date.prototype, "getTimezoneOffset").mockReturnValue(-180);
    onTestFinished(() => {
      vi.restoreAllMocks();
      vi.useRealTimers();
    });
    const dataProvider = setup({ applications: [openApplication] });

    const { vacancy } = await dataProvider.closeVacancyAsFilled({
      vacancyId: 1,
    });

    expect(vacancy.closed_at).toBe("2026-06-15");
  });

  it("records the closure reason on the vacancy", async () => {
    const dataProvider = setup({ applications: [openApplication] });

    await dataProvider.closeVacancyAsFilled({
      vacancyId: 1,
      status: "cancelled",
      closureReason: "cancelled-by-unit",
      rejectionReason: "vacancy-cancelled",
    });

    const { data: vacancy } = await dataProvider.getOne<Vacancy>("vacancies", {
      id: 1,
    });
    expect(vacancy).toMatchObject({
      status: "cancelled",
      closure_reason: "cancelled-by-unit",
    });
  });

  it("leaves the candidates in their stage when declining the rest is off", async () => {
    const dataProvider = setup({ applications: [openApplication] });

    const result = await dataProvider.closeVacancyAsFilled({
      vacancyId: 1,
      rejectOthers: false,
      closureReason: "filled",
    });

    expect(result.rejectedCount).toBe(0);
    expect((await getApplication(dataProvider, 1)).stage_id).toBe(APPLIED);
  });

  it("can be closed again after a decline failed midway", async () => {
    const dataProvider = setup({
      applications: [
        openApplication,
        { ...openApplication, id: 2, candidate_id: 2 },
      ],
    });
    const recruiting = createRecruitingMethods({
      dataProvider: {
        ...dataProvider,
        update: async (resource: string, params: any) => {
          if (resource === "applications" && params.id === 2) {
            throw new Error("Network error");
          }
          return dataProvider.update(resource, params);
        },
      } as DataProvider,
      getCurrentStaffId: async () => 7,
    });

    await expect(
      recruiting.closeVacancyAsFilled({ vacancyId: 1 }),
    ).rejects.toThrow("Network error");
    const { data: vacancy } = await dataProvider.getOne<Vacancy>("vacancies", {
      id: 1,
    });
    expect(vacancy.status).toBe("active");

    const result = await dataProvider.closeVacancyAsFilled({ vacancyId: 1 });
    expect(result.vacancy.status).toBe("filled");
    expect((await getApplication(dataProvider, 1)).stage_id).toBe(DECLINED);
    expect((await getApplication(dataProvider, 2)).stage_id).toBe(DECLINED);
  });

  it("refuses to close a vacancy that is already filled or cancelled", async () => {
    const dataProvider = setup({ applications: [openApplication] });
    await dataProvider.closeVacancyAsFilled({ vacancyId: 1 });

    await expect(
      dataProvider.closeVacancyAsFilled({ vacancyId: 1, status: "cancelled" }),
    ).rejects.toThrow("Only an active vacancy can be closed");
  });
});

describe("replacePipelineStage", () => {
  it("moves every candidate of the stage to the target stage, logs it and deletes the stage", async () => {
    // Arrange: Ann is in Applied, Bob in Interview
    const dataProvider = setup();

    // Act: delete "Interview", sending its candidates to "Applied"
    const result = await dataProvider.replacePipelineStage({
      stageId: INTERVIEW,
      targetStageId: APPLIED,
    });

    // Assert
    expect(result).toEqual({ movedCount: 1 });
    expect((await getApplication(dataProvider, 2)).stage_id).toBe(APPLIED);
    expect((await getApplication(dataProvider, 1)).stage_id).toBe(APPLIED);
    const history = await getHistory(dataProvider);
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      application_id: 2,
      from_stage_id: INTERVIEW,
      to_stage_id: APPLIED,
    });
    await expect(
      dataProvider.getOne("pipeline_stages", { id: INTERVIEW }),
    ).rejects.toThrow();
  });

  it("keeps the rejection reason of candidates moved into a declined stage", async () => {
    const dataProvider = setup({
      applications: [
        {
          id: 1,
          vacancy_id: 1,
          candidate_id: 1,
          stage_id: INTERVIEW,
          index: 0,
          rejection_reason: "not-qualified",
        },
        {
          id: 2,
          vacancy_id: 1,
          candidate_id: 2,
          stage_id: INTERVIEW,
          index: 1,
        },
      ],
    });

    await dataProvider.replacePipelineStage({
      stageId: INTERVIEW,
      targetStageId: DECLINED,
    });

    expect((await getApplication(dataProvider, 1)).rejection_reason).toBe(
      "not-qualified",
    );
    expect((await getApplication(dataProvider, 2)).rejection_reason).toBe(
      "other",
    );
  });

  it("refuses a target stage of another pipeline and changes nothing", async () => {
    const dataProvider = setup({
      pipelines: [
        { id: 1, name: "Recruitment pipeline", is_default: true },
        { id: 2, name: "In-house", is_default: false },
      ],
      pipeline_stages: [
        ...buildDb().pipeline_stages,
        {
          id: 11,
          pipeline_id: 2,
          name: "Applied",
          kind: "in_progress",
          position: 0,
        },
      ],
    });

    await expect(
      dataProvider.replacePipelineStage({
        stageId: INTERVIEW,
        targetStageId: 11,
      }),
    ).rejects.toThrow("same pipeline");

    expect((await getApplication(dataProvider, 2)).stage_id).toBe(INTERVIEW);
    expect(await getHistory(dataProvider)).toHaveLength(0);
    await expect(
      dataProvider.getOne("pipeline_stages", { id: INTERVIEW }),
    ).resolves.toBeTruthy();
  });
});

describe("mergeCandidates", () => {
  it("keeps the further stage when both records are on one vacancy", async () => {
    const dataProvider = setup({
      applications: [
        { id: 1, vacancy_id: 1, candidate_id: 1, stage_id: APPLIED, index: 0 },
        {
          id: 2,
          vacancy_id: 1,
          candidate_id: 2,
          stage_id: RECOMMENDED,
          index: 0,
        },
      ],
    });

    await dataProvider.mergeCandidates(2, 1);

    expect((await getApplication(dataProvider, 1)).stage_id).toBe(RECOMMENDED);
  });

  it("keeps the submission of a declined duplicate application", async () => {
    const stage_entered_at = "2026-12-10T10:00:00.000Z";
    const dataProvider = setup({
      applications: [
        {
          id: 1,
          vacancy_id: 1,
          candidate_id: 1,
          stage_id: APPLIED,
          stage_entered_at,
          index: 0,
        },
        {
          id: 2,
          vacancy_id: 1,
          candidate_id: 2,
          stage_id: DECLINED,
          rejection_reason: "other",
          rejected_at: "2026-12-05T10:00:00.000Z",
          submitted_at: "2026-12-01T10:00:00.000Z",
          submitted_by: 7,
          index: 0,
        },
      ],
    });

    await dataProvider.mergeCandidates(2, 1);

    const kept = await getApplication(dataProvider, 1);
    expect(kept).toMatchObject({
      stage_id: APPLIED,
      stage_entered_at,
      submitted_at: "2026-12-01T10:00:00.000Z",
      submitted_by: 7,
    });
    expect(kept.rejection_reason).toBeUndefined();
    expect(kept.rejected_at).toBeUndefined();
  });

  it("drops the loser's duplicate application and keeps the winner's", async () => {
    const dataProvider = setup({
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
      ],
      applications: [
        { id: 1, vacancy_id: 1, candidate_id: 1, stage_id: APPLIED, index: 0 },
        {
          id: 2,
          vacancy_id: 1,
          candidate_id: 2,
          stage_id: RECOMMENDED,
          index: 0,
        },
      ],
    });

    await dataProvider.mergeCandidates(2, 1);

    const { data: applications } = await dataProvider.getList<Application>(
      "applications",
      {
        pagination: { page: 1, perPage: 10 },
        sort: { field: "id", order: "ASC" },
        filter: {},
      },
    );
    expect(applications.map((application) => application.id)).toEqual([1]);
  });

  it("keeps the issued letters of the merged-away candidate", async () => {
    const letter = { decision_date: "2026-12-01", body: "Recommended" };
    const dataProvider = setup({
      applications: [
        { id: 1, vacancy_id: 1, candidate_id: 1, stage_id: APPLIED, index: 0 },
        {
          id: 2,
          vacancy_id: 1,
          candidate_id: 2,
          stage_id: RECOMMENDED,
          index: 0,
        },
        {
          id: 3,
          vacancy_id: 2,
          candidate_id: 2,
          stage_id: RECOMMENDED,
          index: 0,
        },
      ],
      recommendation_letters: [
        { ...letter, id: 1, application_id: 2, candidate_id: 2, vacancy_id: 1 },
        { ...letter, id: 2, application_id: 3, candidate_id: 2, vacancy_id: 2 },
      ],
    });

    await dataProvider.mergeCandidates(2, 1);

    const { data: letters } = await dataProvider.getList(
      "recommendation_letters",
      {
        pagination: { page: 1, perPage: 10 },
        sort: { field: "id", order: "ASC" },
        filter: {},
      },
    );
    // The letter of the dropped duplicate application joins the kept one
    expect(letters).toMatchObject([
      { id: 1, candidate_id: 1, application_id: 1 },
      { id: 2, candidate_id: 1, application_id: 3 },
    ]);
  });

  it("keeps the history and interviews of a dropped duplicate application", async () => {
    const dataProvider = setup({
      applications: [
        { id: 1, vacancy_id: 1, candidate_id: 1, stage_id: APPLIED, index: 0 },
        {
          id: 2,
          vacancy_id: 1,
          candidate_id: 2,
          stage_id: RECOMMENDED,
          index: 0,
        },
      ],
      application_stage_changes: [
        {
          id: 1,
          application_id: 2,
          from_stage_id: null,
          to_stage_id: RECOMMENDED,
        },
      ],
      interviews: [{ id: 1, application_id: 2, status: "scheduled" }],
    });

    await dataProvider.mergeCandidates(2, 1);

    const { data: interview } = await dataProvider.getOne("interviews", {
      id: 1,
    });
    expect(interview.application_id).toBe(1);
    expect(await getHistory(dataProvider)).toMatchObject([
      { id: 1, application_id: 1 },
    ]);
  });

  it("refuses to merge a candidate into itself", async () => {
    const dataProvider = setup({ applications: [] });

    await expect(dataProvider.mergeCandidates(1, 1)).rejects.toThrow(
      "Two different candidates",
    );
    await expect(
      dataProvider.getOne("candidates", { id: 1 }),
    ).resolves.toBeDefined();
  });
});

describe("who may merge", () => {
  const phone_jsonb = [{ number: "+44 20 7946 0958" }];
  const asRecruiter = () =>
    createDataProvider({
      db: buildDb({
        applications: [],
        candidates: [
          { id: 1, first_name: "Ann", phone_jsonb, tags: [] },
          { id: 2, first_name: "Ann", phone_jsonb, tags: [] },
          { id: 3, first_name: "Cid", tags: [] },
        ],
      }),
      authProvider: {
        getIdentity: async () => ({ id: 7 }),
      } as unknown as AuthProvider,
      latency: 0,
      silent: true,
    });

  it("lets a recruiter merge two records of the same person", async () => {
    const dataProvider = asRecruiter();

    await dataProvider.mergeCandidates(2, 1);

    await expect(
      dataProvider.getOne("candidates", { id: 2 }),
    ).rejects.toThrow();
  });

  it("refuses a recruiter merging records that share nothing", async () => {
    const dataProvider = asRecruiter();

    await expect(dataProvider.mergeCandidates(3, 1)).rejects.toThrow(
      "Only an administrator",
    );
    await expect(
      dataProvider.getOne("candidates", { id: 3 }),
    ).resolves.toBeDefined();
  });
});
