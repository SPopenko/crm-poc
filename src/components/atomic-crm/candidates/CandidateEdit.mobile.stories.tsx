import type { Meta } from "@storybook/react-vite";

import { CandidateEdit } from "./CandidateEdit";
import { Route, Routes } from "react-router";
import { buildCandidate, StoryWrapper } from "@/test/StoryWrapper";
import type { DataProvider } from "ra-core";

const meta = {
  title: "Recruiting CRM/Candidates/Candidate Edit Mobile",
  parameters: {
    layout: "fullscreen",
  },
  globals: {
    viewport: { value: "mobile1", isRotated: false },
  },
} satisfies Meta;

export default meta;

export const CandidateEditBasic = ({
  dataProvider = {},
  silent,
}: {
  dataProvider?: Partial<DataProvider>;
  silent?: boolean;
}) => (
  <StoryWrapper
    initialEntries={["/candidates/1/show"]}
    data={{
      candidates: [
        buildCandidate({
          id: 1,
          email_jsonb: [],
          phone_jsonb: [],
        }),
      ],
    }}
    dataProvider={dataProvider}
    silent={silent}
  >
    <Routes>
      <Route path="/candidates/:id" element={<CandidateEdit />} />
    </Routes>
  </StoryWrapper>
);

export const CandidateEditWithEmailsAndPhones = ({
  dataProvider = {},
  silent,
}: {
  dataProvider?: Partial<DataProvider>;
  silent?: boolean;
}) => (
  <StoryWrapper
    initialEntries={["/candidates/1/show"]}
    data={{
      candidates: [
        buildCandidate({
          id: 1,
          email_jsonb: [{ email: "ada@example.com", type: "Work" }],
          phone_jsonb: [{ number: "0123456789", type: "Work" }],
        }),
      ],
    }}
    dataProvider={dataProvider}
    silent={silent}
  >
    <Routes>
      <Route path="/candidates/:id" element={<CandidateEdit />} />
    </Routes>
  </StoryWrapper>
);

export const CandidateEditWithError = () => (
  <StoryWrapper
    initialEntries={["/candidates/1/show"]}
    data={{
      candidates: [
        buildCandidate({
          id: 1,
          email_jsonb: [],
          phone_jsonb: [],
        }),
      ] as any,
    }}
    dataProvider={{
      update: async (resource, params) => {
        if (resource === "candidates") {
          throw new Error("Failed to update candidate");
        }
        return { data: params.data as any };
      },
    }}
  >
    <Routes>
      <Route path="/candidates/:id" element={<CandidateEdit />} />
    </Routes>
  </StoryWrapper>
);

export const CandidateEditNotFound = () => (
  <StoryWrapper initialEntries={["/candidates/1/show"]}>
    <Routes>
      <Route path="/candidates/:id" element={<CandidateEdit />} />
    </Routes>
  </StoryWrapper>
);
