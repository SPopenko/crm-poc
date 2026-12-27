import { memoryStore } from "ra-core";
import { render } from "vitest-browser-react";
import {
  buildUnit,
  buildCandidate,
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
    staff: [
      { id: ME, first_name: "Jane", last_name: "Doe", administrator: true },
      { id: COLLEAGUE, first_name: "Colin", last_name: "Colleague" },
    ],
    units: [buildUnit({ id: 1, name: "Acme" })],
    candidates: [
      buildCandidate({ id: 1, first_name: "Ann", last_name: "Recent" }),
      buildCandidate({ id: 2, first_name: "Bob", last_name: "Old" }),
      buildCandidate({ id: 3, first_name: "Cid", last_name: "Theirs" }),
    ],
    vacancies: [
      {
        id: 1,
        title: "Backend engineer",
        unit_id: 1,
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
        vacancy_id: 1,
        candidate_id: 1,
        stage_id: INTERVIEW,
        submitted_at: daysAgo(2),
        submitted_by: ME,
      }),
      application({
        id: 2,
        vacancy_id: 1,
        candidate_id: 2,
        stage_id: TESTS,
        submitted_at: daysAgo(120),
        submitted_by: ME,
      }),
      application({
        id: 3,
        vacancy_id: 1,
        candidate_id: 3,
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
      .toHaveAttribute("href", expect.stringContaining("/candidates/1/show"));
    await expect
      .element(screen.getByRole("link", { name: "Backend engineer" }).first())
      .toHaveAttribute("href", expect.stringContaining("/vacancies/1/show"));
    await expect
      .element(screen.getByRole("link", { name: "Acme" }).first())
      .toHaveAttribute("href", expect.stringContaining("/units/1/show"));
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
          filter: { candidate_id: 4 },
          pagination: { page: 1, perPage: 100 },
          sort: { field: "id", order: "ASC" },
        })
      ).data;
    await dataProvider.create("candidates", {
      data: buildCandidate({ id: 4, first_name: "Dee", last_name: "New" }),
    });
    const { data: created } = await dataProvider.create("applications", {
      data: application({ vacancy_id: 1, candidate_id: 4 }),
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
      unit_name: "Acme",
      vacancy_title: "Backend engineer",
      stage_name: "Interview",
      submitted_by_name: "Jane Doe",
    });
    expect(submissions[0].submitted_at).toBeTruthy();
  });
});
