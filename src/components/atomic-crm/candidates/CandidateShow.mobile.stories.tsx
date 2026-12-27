import type { Meta } from "@storybook/react-vite";

import { CandidateShow } from "./CandidateShow";

import { StoryWrapper, buildCandidate } from "@/test/StoryWrapper";

const meta = {
  title: "Recruiting CRM/Candidates/Candidate Show",
  parameters: {
    layout: "fullscreen",
  },
  globals: {
    viewport: { value: "mobile1", isRotated: false },
  },
} satisfies Meta;

export default meta;

const successCandidates = [
  buildCandidate({
    first_name: "Ada",
    id: 1,
    last_name: "Lovelace",
    last_seen: "2025-01-05T10:00:00.000Z",
    title: "CTO",
  }),
];

export const MobileSuccess = () => (
  <StoryWrapper data={{ candidates: successCandidates }}>
    <CandidateShow resource="candidates" id={1} />
  </StoryWrapper>
);
