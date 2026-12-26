import type { AuthProvider, DataProvider } from "ra-core";
import { describe, expect, it } from "vitest";

import type {
  Application,
  ApplicationStageChange,
  ContactNote,
  Job,
} from "../../types";
import type { Db } from "./dataGenerator/types";
import { createRecruitingMethods } from "./recruitingMethods";
import { createDataProvider } from "./dataProvider";

const SOURCED = 1;
const SUBMITTED = 2;
const PLACED = 3;
const REJECTED = 4;

const buildDb = (overrides: Record<string, unknown> = {}) =>
  ({
    configuration: [{ id: 1, config: {} }],
    sales: [{ id: 7, first_name: "Rita", last_name: "Recruiter" }],
    pipelines: [{ id: 1, name: "Agency", is_default: true }],
    pipeline_stages: [
      {
        id: SOURCED,
        pipeline_id: 1,
        name: "Sourced",
        kind: "in_progress",
        position: 0,
      },
      {
        id: SUBMITTED,
        pipeline_id: 1,
        name: "Submitted",
        kind: "interview",
        position: 1,
      },
      {
        id: PLACED,
        pipeline_id: 1,
        name: "Placed",
        kind: "recommended",
        position: 2,
      },
      {
        id: REJECTED,
        pipeline_id: 1,
        name: "Rejected",
        kind: "declined",
        position: 3,
      },
    ],
    companies: [{ id: 1, name: "Acme" }],
    contacts: [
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
    ],
    applications: [
      { id: 1, job_id: 1, contact_id: 1, stage_id: SOURCED, index: 0 },
      { id: 2, job_id: 1, contact_id: 2, stage_id: SUBMITTED, index: 0 },
    ],
    application_stage_changes: [],
    interviews: [],
    contact_notes: [],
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
      toStageId: SUBMITTED,
    });

    const application = await getApplication(dataProvider, 1);
    expect(application.stage_id).toBe(SUBMITTED);
    expect(application.stage_entered_at).toBeTruthy();
    const history = await getHistory(dataProvider);
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      application_id: 1,
      from_stage_id: SOURCED,
      to_stage_id: SUBMITTED,
      to_stage_name: "Submitted",
    });
  });

  it("stamps the submission date only the first time a candidate is submitted", async () => {
    const dataProvider = setup();

    await dataProvider.moveApplication({
      applicationId: 1,
      toStageId: SUBMITTED,
    });
    const firstSubmittedAt = (await getApplication(dataProvider, 1))
      .submitted_at;
    await dataProvider.moveApplication({
      applicationId: 1,
      toStageId: SOURCED,
    });
    await dataProvider.moveApplication({
      applicationId: 1,
      toStageId: SUBMITTED,
    });

    expect(firstSubmittedAt).toBeTruthy();
    expect((await getApplication(dataProvider, 1)).submitted_at).toBe(
      firstSubmittedAt,
    );
  });

  it("refuses to reject a candidate without a reason", async () => {
    const dataProvider = setup();

    await expect(
      dataProvider.moveApplication({ applicationId: 1, toStageId: REJECTED }),
    ).rejects.toThrow("A rejection reason is required");
    expect((await getApplication(dataProvider, 1)).stage_id).toBe(SOURCED);
  });

  it("records the rejection reason, and clears it when the candidate is brought back", async () => {
    const dataProvider = setup();

    await dataProvider.moveApplication({
      applicationId: 1,
      toStageId: REJECTED,
      rejectionReason: "salary-mismatch",
    });
    const rejected = await getApplication(dataProvider, 1);
    await dataProvider.moveApplication({
      applicationId: 1,
      toStageId: SOURCED,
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
      toStageId: SUBMITTED,
      note: { text: "Sent CV to the unit", type: "email" },
    });

    const { data: notes } = await dataProvider.getList<ContactNote>(
      "contact_notes",
      {
        pagination: { page: 1, perPage: 10 },
        sort: { field: "id", order: "ASC" },
        filter: {},
      },
    );
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({
      contact_id: 1,
      application_id: 1,
      text: "Sent CV to the unit",
      type: "email",
    });
  });
});

describe("addCandidatesToJob", () => {
  it("adds new candidates to the first active stage and skips those already in the job", async () => {
    const dataProvider = setup();

    const result = await dataProvider.addCandidatesToJob({
      jobId: 1,
      contactIds: [1, 3],
    });

    expect(result.skippedContactIds).toEqual([1]);
    expect(result.added).toHaveLength(1);
    expect(result.added[0]).toMatchObject({ contact_id: 3, stage_id: SOURCED });
    const history = await getHistory(dataProvider);
    expect(history).toEqual([
      expect.objectContaining({ from_stage_id: null, to_stage_id: SOURCED }),
    ]);
  });
});

describe("closeJobAsFilled", () => {
  it("closes the job and rejects every open application as position filled", async () => {
    const dataProvider = setup({
      applications: [
        { id: 1, job_id: 1, contact_id: 1, stage_id: SOURCED, index: 0 },
        { id: 2, job_id: 1, contact_id: 2, stage_id: PLACED, index: 0 },
        {
          id: 3,
          job_id: 1,
          contact_id: 3,
          stage_id: REJECTED,
          rejection_reason: "not-qualified",
          index: 0,
        },
      ],
    });

    const result = await dataProvider.closeJobAsFilled({ jobId: 1 });

    expect(result.rejectedCount).toBe(1);
    const { data: job } = await dataProvider.getOne<Job>("jobs", { id: 1 });
    expect(job.status).toBe("filled");
    expect(job.closed_at).toBeTruthy();
    expect(await getApplication(dataProvider, 1)).toMatchObject({
      stage_id: REJECTED,
      rejection_reason: "position-filled",
    });
    expect((await getApplication(dataProvider, 2)).stage_id).toBe(PLACED);
    expect((await getApplication(dataProvider, 3)).rejection_reason).toBe(
      "not-qualified",
    );
  });
});

describe("closeJobAsFilled for a vacancy", () => {
  const openApplication = {
    id: 1,
    job_id: 1,
    contact_id: 1,
    stage_id: SOURCED,
    index: 0,
  };

  it("records the closure reason on the vacancy", async () => {
    const dataProvider = setup({ applications: [openApplication] });

    await dataProvider.closeJobAsFilled({
      jobId: 1,
      status: "cancelled",
      closureReason: "cancelled-by-unit",
      rejectionReason: "job-cancelled",
    });

    const { data: job } = await dataProvider.getOne<Job>("jobs", { id: 1 });
    expect(job).toMatchObject({
      status: "cancelled",
      closure_reason: "cancelled-by-unit",
    });
  });

  it("leaves the candidates in their stage when declining the rest is off", async () => {
    const dataProvider = setup({ applications: [openApplication] });

    const result = await dataProvider.closeJobAsFilled({
      jobId: 1,
      rejectOthers: false,
      closureReason: "filled",
    });

    expect(result.rejectedCount).toBe(0);
    expect((await getApplication(dataProvider, 1)).stage_id).toBe(SOURCED);
  });

  it("can be closed again after a decline failed midway", async () => {
    const dataProvider = setup({
      applications: [
        openApplication,
        { ...openApplication, id: 2, contact_id: 2 },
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
      getCurrentSalesId: async () => 7,
    });

    await expect(recruiting.closeJobAsFilled({ jobId: 1 })).rejects.toThrow(
      "Network error",
    );
    const { data: job } = await dataProvider.getOne<Job>("jobs", { id: 1 });
    expect(job.status).toBe("active");

    const result = await dataProvider.closeJobAsFilled({ jobId: 1 });
    expect(result.job.status).toBe("filled");
    expect((await getApplication(dataProvider, 1)).stage_id).toBe(REJECTED);
    expect((await getApplication(dataProvider, 2)).stage_id).toBe(REJECTED);
  });

  it("refuses to close a vacancy that is already filled or cancelled", async () => {
    const dataProvider = setup({ applications: [openApplication] });
    await dataProvider.closeJobAsFilled({ jobId: 1 });

    await expect(
      dataProvider.closeJobAsFilled({ jobId: 1, status: "cancelled" }),
    ).rejects.toThrow("Only an active vacancy can be closed");
  });
});

describe("replacePipelineStage", () => {
  it("moves every candidate of the stage to the target stage, logs it and deletes the stage", async () => {
    // Arrange: Ann is in Sourced, Bob in Submitted
    const dataProvider = setup();

    // Act: delete "Submitted", sending its candidates to "Sourced"
    const result = await dataProvider.replacePipelineStage({
      stageId: SUBMITTED,
      targetStageId: SOURCED,
    });

    // Assert
    expect(result).toEqual({ movedCount: 1 });
    expect((await getApplication(dataProvider, 2)).stage_id).toBe(SOURCED);
    expect((await getApplication(dataProvider, 1)).stage_id).toBe(SOURCED);
    const history = await getHistory(dataProvider);
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      application_id: 2,
      from_stage_id: SUBMITTED,
      to_stage_id: SOURCED,
    });
    await expect(
      dataProvider.getOne("pipeline_stages", { id: SUBMITTED }),
    ).rejects.toThrow();
  });

  it("keeps the rejection reason of candidates moved into a rejected stage", async () => {
    const dataProvider = setup({
      applications: [
        {
          id: 1,
          job_id: 1,
          contact_id: 1,
          stage_id: SUBMITTED,
          index: 0,
          rejection_reason: "not-qualified",
        },
        { id: 2, job_id: 1, contact_id: 2, stage_id: SUBMITTED, index: 1 },
      ],
    });

    await dataProvider.replacePipelineStage({
      stageId: SUBMITTED,
      targetStageId: REJECTED,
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
        { id: 1, name: "Agency", is_default: true },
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
        stageId: SUBMITTED,
        targetStageId: 11,
      }),
    ).rejects.toThrow("same pipeline");

    expect((await getApplication(dataProvider, 2)).stage_id).toBe(SUBMITTED);
    expect(await getHistory(dataProvider)).toHaveLength(0);
    await expect(
      dataProvider.getOne("pipeline_stages", { id: SUBMITTED }),
    ).resolves.toBeTruthy();
  });
});

describe("mergeContacts", () => {
  it("keeps the further stage when both records are on one vacancy", async () => {
    const dataProvider = setup({
      applications: [
        { id: 1, job_id: 1, contact_id: 1, stage_id: SOURCED, index: 0 },
        { id: 2, job_id: 1, contact_id: 2, stage_id: PLACED, index: 0 },
      ],
    });

    await dataProvider.mergeContacts(2, 1);

    expect((await getApplication(dataProvider, 1)).stage_id).toBe(PLACED);
  });

  it("drops the loser's duplicate application and keeps the winner's", async () => {
    const dataProvider = setup({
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
      ],
      applications: [
        { id: 1, job_id: 1, contact_id: 1, stage_id: SOURCED, index: 0 },
        { id: 2, job_id: 1, contact_id: 2, stage_id: PLACED, index: 0 },
      ],
    });

    await dataProvider.mergeContacts(2, 1);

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
        { id: 1, job_id: 1, contact_id: 1, stage_id: SOURCED, index: 0 },
        { id: 2, job_id: 1, contact_id: 2, stage_id: PLACED, index: 0 },
        { id: 3, job_id: 2, contact_id: 2, stage_id: PLACED, index: 0 },
      ],
      recommendation_letters: [
        { ...letter, id: 1, application_id: 2, contact_id: 2, job_id: 1 },
        { ...letter, id: 2, application_id: 3, contact_id: 2, job_id: 2 },
      ],
    });

    await dataProvider.mergeContacts(2, 1);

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
      { id: 1, contact_id: 1, application_id: 1 },
      { id: 2, contact_id: 1, application_id: 3 },
    ]);
  });

  it("keeps the history and interviews of a dropped duplicate application", async () => {
    const dataProvider = setup({
      applications: [
        { id: 1, job_id: 1, contact_id: 1, stage_id: SOURCED, index: 0 },
        { id: 2, job_id: 1, contact_id: 2, stage_id: PLACED, index: 0 },
      ],
      application_stage_changes: [
        { id: 1, application_id: 2, from_stage_id: null, to_stage_id: PLACED },
      ],
      interviews: [{ id: 1, application_id: 2, status: "scheduled" }],
    });

    await dataProvider.mergeContacts(2, 1);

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

    await expect(dataProvider.mergeContacts(1, 1)).rejects.toThrow(
      "Two different candidates",
    );
    await expect(
      dataProvider.getOne("contacts", { id: 1 }),
    ).resolves.toBeDefined();
  });
});

describe("who may merge", () => {
  const phone_jsonb = [{ number: "+44 20 7946 0958" }];
  const asRecruiter = () =>
    createDataProvider({
      db: buildDb({
        applications: [],
        contacts: [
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

    await dataProvider.mergeContacts(2, 1);

    await expect(dataProvider.getOne("contacts", { id: 2 })).rejects.toThrow();
  });

  it("refuses a recruiter merging records that share nothing", async () => {
    const dataProvider = asRecruiter();

    await expect(dataProvider.mergeContacts(3, 1)).rejects.toThrow(
      "Only an administrator",
    );
    await expect(
      dataProvider.getOne("contacts", { id: 3 }),
    ).resolves.toBeDefined();
  });
});
