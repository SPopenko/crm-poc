import { render } from "vitest-browser-react";
import { commands } from "vitest/browser";

import { StoryWrapper } from "@/test/StoryWrapper";
import type { RecommendationLetter } from "../types";
import { LetterViewDialog } from "./LetterViewDialog";

const letter = {
  id: 1,
  letter_number: "RL-2031-0001",
  decision_date: "2031-03-04",
  body: "Recommended",
} as RecommendationLetter;

describe("LetterViewDialog", () => {
  afterEach(() => commands.setTimezone(""));

  it.each(["America/Los_Angeles", "Pacific/Kiritimati"])(
    "shows the stored decision date in %s",
    async (timezone) => {
      await commands.setTimezone(timezone);

      const screen = await render(
        <StoryWrapper>
          <LetterViewDialog letter={letter} onClose={() => {}} />
        </StoryWrapper>,
      );

      await expect
        .element(screen.getByText("March 4, 2031", { exact: false }))
        .toBeVisible();
    },
  );
});
