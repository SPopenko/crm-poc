import type { Meta } from "@storybook/react-vite";
import { ResourceContextProvider } from "ra-core";

import { CandidateList } from "./CandidateList";

import {
  StoryWrapper,
  buildCandidate,
  buildStaffMember,
} from "@/test/StoryWrapper";

const meta = {
  title: "Recruiting CRM/Candidates/Candidate List",
  parameters: {
    layout: "fullscreen",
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

export const DesktopEmpty = () => (
  <StoryWrapper>
    <ResourceContextProvider value="candidates">
      <CandidateList />
    </ResourceContextProvider>
  </StoryWrapper>
);

export const DesktopSuccess = () => (
  <StoryWrapper data={{ candidates: successCandidates }}>
    <ResourceContextProvider value="candidates">
      <CandidateList />
    </ResourceContextProvider>
  </StoryWrapper>
);

export const DesktopLoading = () => (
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
      <CandidateList />
    </ResourceContextProvider>
  </StoryWrapper>
);

export const DesktopError = () => (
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
      <CandidateList />
    </ResourceContextProvider>
  </StoryWrapper>
);

export const DesktopManyTags = () => (
  <StoryWrapper
    data={{
      candidates: successCandidates,
      tags: Array.from({ length: 25 }, (_, index) => ({
        id: index + 1,
        name: `Tag ${String(index + 1).padStart(2, "0")}`,
        color: "#eddcd2",
      })),
    }}
  >
    <ResourceContextProvider value="candidates">
      <CandidateList />
    </ResourceContextProvider>
  </StoryWrapper>
);

/** A link or saved filter from before the Location filter read the city */
export const DesktopOldLocationFilter = () => (
  <StoryWrapper
    data={{
      candidates: [
        buildCandidate({
          first_name: "Ada",
          id: 1,
          last_name: "Lovelace",
          city: "New York",
          location: "Elsewhere",
        }),
        buildCandidate({
          first_name: "Grace",
          id: 2,
          last_name: "Hopper",
          location: "Berlin",
        }),
      ],
    }}
    initialEntries={[
      `/?filter=${encodeURIComponent(JSON.stringify({ "location@ilike": "new york" }))}`,
    ]}
  >
    <ResourceContextProvider value="candidates">
      <CandidateList />
    </ResourceContextProvider>
  </StoryWrapper>
);

const dataForBulkAddTag = {
  candidates: [
    buildCandidate({
      first_name: "Ada",
      id: 1,
      last_name: "Lovelace",
      tags: [1],
    }),
    buildCandidate({
      first_name: "Grace",
      id: 2,
      last_name: "Hopper",
      tags: [],
    }),
  ],
  tags: [{ color: "#A5B4FC", id: 1, name: "VIP" }],
};

export const BulkTagButton = () => (
  <StoryWrapper data={dataForBulkAddTag}>
    <ResourceContextProvider value="candidates">
      <CandidateList />
    </ResourceContextProvider>
  </StoryWrapper>
);

const dataForAccountManagerFilter = {
  candidates: [
    buildCandidate({
      first_name: "Ada",
      id: 1,
      last_name: "Lovelace",
      staff_id: 0,
    }),
    buildCandidate({
      first_name: "Grace",
      id: 2,
      last_name: "Hopper",
      staff_id: 1,
    }),
  ],
  staff: [
    buildStaffMember({ administrator: true, first_name: "Jane", id: 0 }),
    buildStaffMember({
      administrator: false,
      email: "marie.curie@example.com",
      first_name: "Marie",
      id: 1,
      last_name: "Curie",
      user_id: "1",
    }),
  ],
};

export const AdminAccountManagerFilter = () => (
  <StoryWrapper data={dataForAccountManagerFilter}>
    <ResourceContextProvider value="candidates">
      <CandidateList />
    </ResourceContextProvider>
  </StoryWrapper>
);

export const NonAdminAccountManagerFilter = () => (
  <StoryWrapper
    authProvider={{
      canAccess: async ({ resource }) => resource !== "staff",
    }}
    data={dataForAccountManagerFilter}
  >
    <ResourceContextProvider value="candidates">
      <CandidateList />
    </ResourceContextProvider>
  </StoryWrapper>
);

const dataForCitizenship = {
  candidates: [
    buildCandidate({
      first_name: "Oleh",
      id: 1,
      last_name: "Kravets",
      candidate_code: "UA-104552-c",
      citizenship: "UA",
      civilian_job: "Electrician",
      city: "Kyiv",
      available_from: "2020-01-01",
    }),
    buildCandidate({
      first_name: "João",
      id: 2,
      last_name: "Silva",
      candidate_code: "FN-000318-L",
      citizenship: "PT",
      civilian_job: "Paramedic",
      city: "Porto",
    }),
  ],
};

export const CitizenshipFilter = () => (
  <StoryWrapper data={dataForCitizenship}>
    <ResourceContextProvider value="candidates">
      <CandidateList />
    </ResourceContextProvider>
  </StoryWrapper>
);
