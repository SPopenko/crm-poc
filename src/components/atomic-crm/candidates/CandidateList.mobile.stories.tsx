import type { Meta } from "@storybook/react-vite";
import { ResourceContextProvider } from "ra-core";

import { CandidateListMobile } from "./CandidateList";
import { LOCATION_FILTER } from "./CandidateListFilterValues";

import { StoryWrapper, buildCandidate } from "@/test/StoryWrapper";

const meta = {
  title: "Recruiting CRM/Candidates/Candidate List",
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
  buildCandidate({
    first_name: "Grace",
    id: 2,
    last_name: "Hopper",
    last_seen: "2025-01-06T11:00:00.000Z",
    title: "Rear Admiral",
  }),
];

export const MobileEmpty = () => (
  <StoryWrapper>
    <ResourceContextProvider value="candidates">
      <CandidateListMobile />
    </ResourceContextProvider>
  </StoryWrapper>
);

export const MobileSuccess = () => (
  <StoryWrapper data={{ candidates: successCandidates }}>
    <ResourceContextProvider value="candidates">
      <CandidateListMobile />
    </ResourceContextProvider>
  </StoryWrapper>
);

export const MobileWithNameSearch = () => (
  <StoryWrapper
    data={{ candidates: successCandidates }}
    initialEntries={[
      `/?filter=${encodeURIComponent(JSON.stringify({ q: "Lovelace" }))}`,
    ]}
  >
    <ResourceContextProvider value="candidates">
      <CandidateListMobile />
    </ResourceContextProvider>
  </StoryWrapper>
);

export const MobileWithLocationFilter = () => (
  <StoryWrapper
    data={{
      candidates: [
        buildCandidate({
          first_name: "Ada",
          id: 1,
          last_name: "Lovelace",
          city: "New York",
        }),
        buildCandidate({ first_name: "Grace", id: 2, last_name: "Hopper" }),
      ],
    }}
    initialEntries={[
      `/?filter=${encodeURIComponent(JSON.stringify({ [LOCATION_FILTER]: "new york" }))}`,
    ]}
  >
    <ResourceContextProvider value="candidates">
      <CandidateListMobile />
    </ResourceContextProvider>
  </StoryWrapper>
);

const manyTags = Array.from({ length: 25 }, (_, index) => ({
  id: index + 1,
  name: `Tag ${String(index + 1).padStart(2, "0")}`,
  color: "#eddcd2",
}));

export const MobileWithLateTagFilter = () => (
  <StoryWrapper
    data={{ candidates: successCandidates, tags: manyTags }}
    initialEntries={[
      `/?filter=${encodeURIComponent(JSON.stringify({ "tags@cs": "{25}" }))}`,
    ]}
  >
    <ResourceContextProvider value="candidates">
      <CandidateListMobile />
    </ResourceContextProvider>
  </StoryWrapper>
);

export const MobileLoading = () => (
  <StoryWrapper
    dataProvider={{
      getList: async (resource) => {
        if (resource === "candidates") {
          await new Promise(() => {});
        }
        return { data: [], total: 0 };
      },
    }}
  >
    <ResourceContextProvider value="candidates">
      <CandidateListMobile />
    </ResourceContextProvider>
  </StoryWrapper>
);

export const MobileError = () => (
  <StoryWrapper
    dataProvider={{
      getList: async (resource) => {
        if (resource === "candidates") {
          throw new Error("Error loading candidates");
        }
        return { data: [], total: 0 };
      },
    }}
  >
    <ResourceContextProvider value="candidates">
      <CandidateListMobile />
    </ResourceContextProvider>
  </StoryWrapper>
);
