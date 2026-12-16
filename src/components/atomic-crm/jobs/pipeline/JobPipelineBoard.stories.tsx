import type { Meta } from "@storybook/react-vite";

import type { Db } from "../../providers/fakerest/dataGenerator/types";
import type { Application, Job, Offer } from "../../types";
import { StoryWrapper, buildCompany, buildContact } from "@/test/StoryWrapper";

const meta = {
  title: "Atomic CRM/Jobs/Pipeline board",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) =>
  new Date(Date.now() - days * DAY).toISOString();

/**
 * Seeded "Agency – tech" pipeline (FakeRest ids): 1 Sourced, 2 Screening,
 * 3 Tech test (SLA 7), 4 Submitted to client, 5 Client interview, 6 Offer,
 * 7 Placed, 8 Rejected.
 */
const STAGE = {
  sourced: 1,
  screening: 2,
  techTest: 3,
  submitted: 4,
  interview: 5,
  offer: 6,
  placed: 7,
  rejected: 8,
} as const;

const job: Job = {
  id: 1,
  title: "Senior Frontend Engineer",
  company_id: 1,
  job_type_id: 1,
  pipeline_id: 1,
  status: "active",
  workplace: "hybrid",
  employment_type: "permanent",
  openings: 1,
  skills: ["React"],
  opened_at: daysAgo(30),
};

const application = (
  id: number,
  stageId: number,
  index: number,
  enteredDaysAgo: number,
  overrides: Partial<Application> = {},
): Application => ({
  id,
  job_id: 1,
  contact_id: id,
  stage_id: stageId,
  stage_entered_at: daysAgo(enteredDaysAgo),
  index,
  ...overrides,
});

const boardData = (): Partial<Db> => ({
  companies: [buildCompany({ id: 1, name: "Lumora Software" })],
  contacts: [
    buildContact({ id: 1, first_name: "Ada", last_name: "Lovelace" }),
    buildContact({
      id: 2,
      first_name: "Alan",
      last_name: "Turing",
      title: "Backend engineer",
      skills: ["Rust"],
    }),
    buildContact({ id: 3, first_name: "Grace", last_name: "Hopper" }),
    buildContact({ id: 4, first_name: "Linus", last_name: "Torvalds" }),
    buildContact({ id: 5, first_name: "Margaret", last_name: "Hamilton" }),
    buildContact({ id: 6, first_name: "Ken", last_name: "Thompson" }),
  ],
  jobs: [job],
  applications: [
    application(1, STAGE.sourced, 0, 1),
    application(2, STAGE.sourced, 1, 2),
    application(3, STAGE.techTest, 0, 10),
    application(4, STAGE.submitted, 0, 3, {
      submitted_at: daysAgo(3),
    }),
    application(5, STAGE.offer, 0, 2),
    application(6, STAGE.rejected, 0, 4, {
      rejection_reason: "Salary expectations too high",
      rejected_at: daysAgo(4),
    }),
  ] as Application[],
  offers: [
    {
      id: 1,
      application_id: 5,
      salary: 125000,
      status: "extended",
    } as Offer,
  ],
});

export const Desktop = () => (
  <StoryWrapper data={boardData()} initialEntries={["/jobs/1/show"]}>
    <></>
  </StoryWrapper>
);

export const Empty = () => (
  <StoryWrapper
    data={{ ...boardData(), applications: [], offers: [] }}
    initialEntries={["/jobs/1/show"]}
  >
    <></>
  </StoryWrapper>
);
