import type { Meta } from "@storybook/react-vite";

import type { Db } from "../../providers/fakerest/dataGenerator/types";
import type { Application, Vacancy } from "../../types";
import { StoryWrapper, buildUnit, buildCandidate } from "@/test/StoryWrapper";

const meta = {
  title: "Atomic CRM/Vacancies/Pipeline board",
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) =>
  new Date(Date.now() - days * DAY).toISOString();

/**
 * The single recruitment pipeline (FakeRest ids): 1 Applied, 2 Screening call,
 * 3 Documents check, 4 Tests, 5 Interview, 6 Recommended, 7 Declined.
 */
const STAGE = {
  applied: 1,
  screening: 2,
  documents: 3,
  tests: 4,
  interview: 5,
  recommended: 6,
  declined: 7,
} as const;

const vacancy: Vacancy = {
  id: 1,
  title: "Senior Frontend Engineer",
  unit_id: 1,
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
  vacancy_id: 1,
  candidate_id: id,
  stage_id: stageId,
  stage_entered_at: daysAgo(enteredDaysAgo),
  index,
  ...overrides,
});

const boardData = (): Partial<Db> => ({
  units: [buildUnit({ id: 1, name: "Lumora Software" })],
  candidates: [
    buildCandidate({ id: 1, first_name: "Ada", last_name: "Lovelace" }),
    buildCandidate({
      id: 2,
      first_name: "Alan",
      last_name: "Turing",
      title: "Backend engineer",
      skills: ["Rust"],
    }),
    buildCandidate({ id: 3, first_name: "Grace", last_name: "Hopper" }),
    buildCandidate({ id: 4, first_name: "Linus", last_name: "Torvalds" }),
    buildCandidate({ id: 5, first_name: "Margaret", last_name: "Hamilton" }),
    buildCandidate({ id: 6, first_name: "Ken", last_name: "Thompson" }),
  ],
  vacancies: [vacancy],
  applications: [
    application(1, STAGE.applied, 0, 1),
    application(2, STAGE.applied, 1, 2),
    application(3, STAGE.documents, 0, 10),
    application(4, STAGE.interview, 0, 3, {
      submitted_at: daysAgo(3),
    }),
    application(5, STAGE.tests, 0, 2),
    application(6, STAGE.declined, 0, 4, {
      rejection_reason: "Salary expectations too high",
      rejected_at: daysAgo(4),
    }),
  ] as Application[],
});

export const Desktop = () => (
  <StoryWrapper data={boardData()} initialEntries={["/vacancies/1/show"]}>
    <></>
  </StoryWrapper>
);

export const Empty = () => (
  <StoryWrapper
    data={{ ...boardData(), applications: [] }}
    initialEntries={["/vacancies/1/show"]}
  >
    <></>
  </StoryWrapper>
);
