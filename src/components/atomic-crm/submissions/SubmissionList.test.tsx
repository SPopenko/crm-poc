import { memoryStore } from "ra-core";
import { render } from "vitest-browser-react";
import {
  buildCompany,
  buildContact,
  createCrmDb,
  createTestAuthProvider,
  StoryWrapper,
} from "@/test/StoryWrapper";

import { createDataProvider } from "../providers/fakerest";
import type { Db } from "../providers/fakerest/dataGenerator/types";
import type { Submission } from "../types";
import { SubmissionList } from "./SubmissionList";

// Stage ids of the single recruitment pipeline (generatePipelines)
const SCREENING = 2;
const TESTS = 4;
const INTERVIEW = 5;

const ME = 0;
const COLLEAGUE = 1;
const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) =>
  new Date(Date.now() - days * DAY_MS).toISOString();

const application = (overrides: Record<string, unknown>) => ({
  stage_id: SCREENING,
  index: 0,
  stage_entered_at: daysAgo(1),
  submitted_at: null,
  submitted_by: null,
  created_at: daysAgo(200),
  ...overrides,
});

const buildData = (): Partial<Db> =>
  ({
    sales: [
      { id: ME, first_name: "Jane", last_name: "Doe", administrator: true },
      { id: COLLEAGUE, first_name: "Colin", last_name: "Colleague" },
    ],
    companies: [buildCompany({ id: 1, name: "Acme" })],
    contacts: [
      buildContact({ id: 1, first_name: "Ann", last_name: "Recent" }),
      buildContact({ id: 2, first_name: "Bob", last_name: "Old" }),
      buildContact({ id: 3, first_name: "Cid", last_name: "Theirs" }),
    ],
    jobs: [
      {
        id: 1,
        title: "Backend engineer",
        company_id: 1,
        pipeline_id: 1,
        status: "active",
        openings: 1,
        skills: [],
        opened_at: daysAgo(200),
      },
    ],
    applications: [
      application({
        id: 1,
        job_id: 1,
        contact_id: 1,
        stage_id: INTERVIEW,
        submitted_at: daysAgo(2),
        submitted_by: ME,
      }),
      application({
        id: 2,
        job_id: 1,
        contact_id: 2,
        stage_id: TESTS,
        submitted_at: daysAgo(120),
        submitted_by: ME,
      }),
      application({
        id: 3,
        job_id: 1,
        contact_id: 3,
        stage_id: INTERVIEW,
        submitted_at: daysAgo(3),
        submitted_by: COLLEAGUE,
      }),
    ],
  }) as unknown as Partial<Db>;

describe("Submissions page", () => {
  it("lists every submission with submitter and current stage, without a summary line", async () => {
    const screen = await render(
      <StoryWrapper data={buildData()}>
        <SubmissionList />
      </StoryWrapper>,
    );

    await expect.element(screen.getByText("Ann Recent")).toBeVisible();
    await expect.element(screen.getByText("Colin Colleague")).toBeVisible();
    await expect.element(screen.getByRole("status")).not.toBeInTheDocument();
  });

  it("links the candidate, vacancy and unit to their pages", async () => {
    const screen = await render(
      <StoryWrapper data={buildData()}>
        <SubmissionList />
      </StoryWrapper>,
    );
    await expect.element(screen.getByText("Ann Recent")).toBeVisible();

    await expect
      .element(screen.getByRole("link", { name: "Ann Recent" }))
      .toHaveAttribute("href", expect.stringContaining("/contacts/1/show"));
    await expect
      .element(screen.getByRole("link", { name: "Backend engineer" }).first())
      .toHaveAttribute("href", expect.stringContaining("/jobs/1/show"));
    await expect
      .element(screen.getByRole("link", { name: "Acme" }).first())
      .toHaveAttribute("href", expect.stringContaining("/companies/1/show"));
  });

  it("keeps only my submissions when 'Mine' is on", async () => {
    const screen = await render(
      <StoryWrapper data={buildData()}>
        <SubmissionList />
      </StoryWrapper>,
    );
    await expect.element(screen.getByText("Cid Theirs")).toBeVisible();

    await screen.getByRole("switch", { name: "Mine" }).click();

    await expect
      .element(screen.getByText("Cid Theirs"))
      .not.toBeInTheDocument();
    await expect.element(screen.getByText("Ann Recent")).toBeVisible();
  });

  it("keeps only recent submissions on the 'This month' tab", async () => {
    const screen = await render(
      <StoryWrapper data={buildData()}>
        <SubmissionList />
      </StoryWrapper>,
    );
    await expect.element(screen.getByText("Bob Old")).toBeVisible();

    await screen.getByRole("tab", { name: "This month" }).click();

    await expect.element(screen.getByText("Bob Old")).not.toBeInTheDocument();
    await expect.element(screen.getByText("Ann Recent")).toBeVisible();
  });
});

describe("Submissions period saved on an earlier day", () => {
  it("shows the whole log instead of filtering behind the All tab", async () => {
    const store = memoryStore();
    store.setItem("submissions.listParams", {
      filter: { "submitted_at@gte": daysAgo(10) },
    });
    const screen = await render(
      <StoryWrapper data={buildData()} store={store}>
        <SubmissionList />
      </StoryWrapper>,
    );

    await expect.element(screen.getByText("Bob Old")).toBeVisible();
  });
});

describe("submissions view", () => {
  it("records a submission once, with its submitter, however often the card moves", async () => {
    const dataProvider = createDataProvider({
      db: createCrmDb(buildData()),
      latency: 0,
      silent: true,
      authProvider: createTestAuthProvider(),
    });
    const listSubmissions = async () =>
      (
        await dataProvider.getList<Submission>("submissions", {
          filter: { contact_id: 4 },
          pagination: { page: 1, perPage: 100 },
          sort: { field: "id", order: "ASC" },
        })
      ).data;
    await dataProvider.create("contacts", {
      data: buildContact({ id: 4, first_name: "Dee", last_name: "New" }),
    });
    const { data: created } = await dataProvider.create("applications", {
      data: application({ job_id: 1, contact_id: 4 }),
    });

    await dataProvider.moveApplication({
      applicationId: created.id,
      toStageId: INTERVIEW,
    });
    await dataProvider.moveApplication({
      applicationId: created.id,
      toStageId: TESTS,
    });
    await dataProvider.moveApplication({
      applicationId: created.id,
      toStageId: INTERVIEW,
    });

    const submissions = await listSubmissions();
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toMatchObject({
      company_name: "Acme",
      job_title: "Backend engineer",
      stage_name: "Interview",
      submitted_by_name: "Jane Doe",
    });
    expect(submissions[0].submitted_at).toBeTruthy();
  });
});
