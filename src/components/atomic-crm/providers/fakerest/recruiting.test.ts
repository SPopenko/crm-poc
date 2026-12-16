import { describe, expect, it } from "vitest";

import type {
  Application,
  ApplicationStageChange,
  Contact,
  ContactNote,
  Job,
  Placement,
} from "../../types";
import type { Db } from "./dataGenerator/types";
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
        kind: "active",
        position: 0,
      },
      {
        id: SUBMITTED,
        pipeline_id: 1,
        name: "Submitted",
        kind: "submitted",
        position: 1,
      },
      {
        id: PLACED,
        pipeline_id: 1,
        name: "Placed",
        kind: "placed",
        position: 2,
      },
      {
        id: REJECTED,
        pipeline_id: 1,
        name: "Rejected",
        kind: "rejected",
        position: 3,
      },
    ],
    job_types: [],
    companies: [{ id: 1, name: "Acme", fee_percent: 25, guarantee_days: 60 }],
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
        fee_percent: null,
        sales_id: 7,
      },
    ],
    applications: [
      { id: 1, job_id: 1, contact_id: 1, stage_id: SOURCED, index: 0 },
      { id: 2, job_id: 1, contact_id: 2, stage_id: SUBMITTED, index: 0 },
    ],
    application_stage_changes: [],
    interviews: [],
    offers: [],
    placements: [],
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
      note: { text: "Sent CV to the hiring manager", type: "email" },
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
      text: "Sent CV to the hiring manager",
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

describe("placeApplication", () => {
  const getPlacements = async (dataProvider: ReturnType<typeof setup>) =>
    (
      await dataProvider.getList<Placement>("placements", {
        pagination: { page: 1, perPage: 10 },
        sort: { field: "id", order: "ASC" },
        filter: {},
      })
    ).data;

  it("uses the client's fee and guarantee when the job has none", async () => {
    const dataProvider = setup();

    const result = await dataProvider.placeApplication({
      applicationId: 2,
      salary: 100000,
      startDate: "2027-01-04",
    });

    expect(result.placement).toMatchObject({
      fee_percent: 25,
      fee_amount: 25000,
      guarantee_end_date: "2027-03-05",
      sales_id: 7,
    });
    expect(await getPlacements(dataProvider)).toHaveLength(1);
  });

  it("falls back to the default fee and guarantee from settings", async () => {
    const dataProvider = setup({
      companies: [
        { id: 1, name: "Acme", fee_percent: null, guarantee_days: null },
      ],
    });

    const { placement } = await dataProvider.placeApplication({
      applicationId: 2,
      salary: 80000,
      startDate: "2027-01-01",
    });

    expect(placement.fee_percent).toBe(20);
    expect(placement.fee_amount).toBe(16000);
    expect(placement.guarantee_end_date).toBe("2027-04-01");
  });

  it("prefers the job's own fee over the client's", async () => {
    const dataProvider = setup({
      jobs: [
        {
          id: 1,
          title: "Backend engineer",
          company_id: 1,
          pipeline_id: 1,
          status: "active",
          openings: 1,
          fee_percent: 18,
          sales_id: 7,
        },
      ],
    });

    const { placement } = await dataProvider.placeApplication({
      applicationId: 2,
      salary: 50000,
      startDate: "2027-01-01",
    });

    expect(placement.fee_percent).toBe(18);
    expect(placement.fee_amount).toBe(9000);
  });

  it("moves the card to Placed, marks the candidate placed and reports a filled job", async () => {
    const dataProvider = setup();

    const result = await dataProvider.placeApplication({
      applicationId: 2,
      salary: 100000,
      startDate: "2027-01-04",
    });

    expect(result.jobFilled).toBe(true);
    expect((await getApplication(dataProvider, 2)).stage_id).toBe(PLACED);
    const { data: contact } = await dataProvider.getOne<Contact>("contacts", {
      id: 2,
    });
    expect(contact.status).toBe("placed");
  });

  it("does not report the job as filled while openings remain", async () => {
    const dataProvider = setup({
      jobs: [
        {
          id: 1,
          title: "Backend engineer",
          company_id: 1,
          pipeline_id: 1,
          status: "active",
          openings: 2,
          fee_percent: null,
          sales_id: 7,
        },
      ],
    });

    const result = await dataProvider.placeApplication({
      applicationId: 2,
      salary: 100000,
      startDate: "2027-01-04",
    });

    expect(result.jobFilled).toBe(false);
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
          kind: "active",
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

describe("switchJobPipeline", () => {
  const APPLIED = 11;
  const HIRED = 12;
  const DECLINED = 13;
  const inHousePipeline = () => ({
    pipelines: [
      { id: 1, name: "Agency", is_default: true },
      { id: 2, name: "In-house", is_default: false },
    ],
    pipeline_stages: [
      ...(buildDb().pipeline_stages as unknown as object[]),
      {
        id: APPLIED,
        pipeline_id: 2,
        name: "Applied",
        kind: "active",
        position: 0,
      },
      { id: HIRED, pipeline_id: 2, name: "Hired", kind: "placed", position: 1 },
      {
        id: DECLINED,
        pipeline_id: 2,
        name: "Declined",
        kind: "rejected",
        position: 2,
      },
    ],
  });

  it("moves every application to its mapped stage and points the job to the new pipeline", async () => {
    // Arrange: Ann in Sourced, Bob in Submitted
    const dataProvider = setup(inHousePipeline());

    // Act
    const job = await dataProvider.switchJobPipeline({
      jobId: 1,
      pipelineId: 2,
      stageMapping: { [SOURCED]: APPLIED, [SUBMITTED]: APPLIED },
    });

    // Assert
    expect(job.pipeline_id).toBe(2);
    expect((await getApplication(dataProvider, 1)).stage_id).toBe(APPLIED);
    expect((await getApplication(dataProvider, 2)).stage_id).toBe(APPLIED);
    const history = await getHistory(dataProvider);
    expect(
      history.map(({ application_id, to_stage_name }) => [
        application_id,
        to_stage_name,
      ]),
    ).toEqual([
      [1, "Applied"],
      [2, "Applied"],
    ]);
  });

  it("gives a mapped rejected stage a reason, keeping the one already recorded", async () => {
    const dataProvider = setup({
      ...inHousePipeline(),
      applications: [
        {
          id: 1,
          job_id: 1,
          contact_id: 1,
          stage_id: REJECTED,
          index: 0,
          rejection_reason: "salary",
        },
        { id: 2, job_id: 1, contact_id: 2, stage_id: SOURCED, index: 0 },
      ],
    });

    await dataProvider.switchJobPipeline({
      jobId: 1,
      pipelineId: 2,
      stageMapping: { [REJECTED]: DECLINED, [SOURCED]: DECLINED },
    });

    expect((await getApplication(dataProvider, 1)).rejection_reason).toBe(
      "salary",
    );
    expect((await getApplication(dataProvider, 2)).rejection_reason).toBe(
      "other",
    );
  });

  it("refuses to switch while a stage in use has no mapping, without moving anyone", async () => {
    const dataProvider = setup(inHousePipeline());

    await expect(
      dataProvider.switchJobPipeline({
        jobId: 1,
        pipelineId: 2,
        stageMapping: { [SOURCED]: APPLIED },
      }),
    ).rejects.toThrow("No stage of the new pipeline is mapped");

    expect((await getApplication(dataProvider, 1)).stage_id).toBe(SOURCED);
    expect((await getApplication(dataProvider, 2)).stage_id).toBe(SUBMITTED);
    expect(await getHistory(dataProvider)).toHaveLength(0);
    const { data: job } = await dataProvider.getOne<Job>("jobs", { id: 1 });
    expect(job.pipeline_id).toBe(1);
  });
});

describe("mergeContacts", () => {
  it("keeps the loser's placement and hiring manager links, and drops their duplicate application", async () => {
    const dataProvider = setup({
      jobs: [
        {
          id: 1,
          title: "Backend engineer",
          company_id: 1,
          pipeline_id: 1,
          status: "active",
          openings: 1,
          fee_percent: null,
          sales_id: 7,
          hiring_manager_id: 2,
        },
      ],
      applications: [
        { id: 1, job_id: 1, contact_id: 1, stage_id: SOURCED, index: 0 },
        { id: 2, job_id: 1, contact_id: 2, stage_id: PLACED, index: 0 },
      ],
      placements: [
        {
          id: 1,
          application_id: 2,
          job_id: 1,
          contact_id: 2,
          company_id: 1,
          salary: 90000,
          start_date: "2027-01-04",
        },
      ],
    });

    await dataProvider.mergeContacts(2, 1);

    const { data: placement } = await dataProvider.getOne<Placement>(
      "placements",
      { id: 1 },
    );
    expect(placement).toMatchObject({ contact_id: 1, application_id: 1 });
    const { data: job } = await dataProvider.getOne<Job>("jobs", { id: 1 });
    expect(job.hiring_manager_id).toBe(1);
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
});
