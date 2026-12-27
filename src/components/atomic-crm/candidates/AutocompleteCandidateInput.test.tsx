import { Form } from "ra-core";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { ReferenceArrayInput } from "@/components/admin/reference-array-input";
import { buildCandidate, StoryWrapper } from "@/test/StoryWrapper";

import { AutocompleteCandidateInput } from "./AutocompleteCandidateInput";

describe("AutocompleteCandidateInput", () => {
  it("shows a selected candidate as a name-only chip", async () => {
    // Arrange
    const screen = await render(
      <StoryWrapper
        data={{ candidates: [buildCandidate({ id: 1, title: "CTO" })] }}
      >
        <Form record={{ candidate_ids: [1] }}>
          <ReferenceArrayInput
            source="candidate_ids"
            reference="candidates_summary"
          >
            <AutocompleteCandidateInput label="Candidates" />
          </ReferenceArrayInput>
        </Form>
      </StoryWrapper>,
    );

    // Assert
    await expect.element(screen.getByText(/Ada Lovelace/)).toBeVisible();
    await expect.element(screen.getByText("CTO")).not.toBeInTheDocument();
  });
});
