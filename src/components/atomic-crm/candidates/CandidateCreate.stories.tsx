import type { Meta } from "@storybook/react-vite";

import { CandidateCreate } from "./CandidateCreate";
import { buildCandidate, StoryWrapper } from "@/test/StoryWrapper";
import type { DataProvider } from "ra-core";

const meta = {
  title: "Recruiting CRM/Candidates/Candidate Create",
  parameters: {
    layout: "fullscreen",
  },
  globals: {
    viewport: { value: "responsive", isRotated: false },
  },
} satisfies Meta;

export default meta;

export const CandidateCreateBasic = ({
  dataProvider = {},
  silent,
}: {
  dataProvider?: Partial<DataProvider>;
  silent?: boolean;
}) => (
  <StoryWrapper
    initialEntries={["/candidates/create"]}
    data={{
      candidates: [
        buildCandidate({
          id: 1,
          email_jsonb: [],
          phone_jsonb: [],
        }),
      ] as any,
    }}
    dataProvider={dataProvider}
    silent={silent}
  >
    <CandidateCreate />
  </StoryWrapper>
);

export const CandidateCreateBasicWithError = () => (
  <StoryWrapper
    initialEntries={["/candidates/create"]}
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
      create: async (resource, params) => {
        if (resource === "candidates") {
          throw new Error("Failed to create candidate");
        }
        return { data: params.data as any };
      },
    }}
  >
    <CandidateCreate />
  </StoryWrapper>
);
