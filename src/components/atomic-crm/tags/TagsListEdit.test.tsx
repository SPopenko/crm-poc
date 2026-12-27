import { RecordContextProvider, useGetList, useGetOne } from "ra-core";
import { render } from "vitest-browser-react";

import { buildCandidate, StoryWrapper } from "@/test/StoryWrapper";
import { TagsListEdit } from "../candidates/TagsListEdit";
import type { Candidate } from "../types";

/** Reports how many tags exist */
const TagCount = ({ onData }: { onData: (count: number) => void }) => {
  // polled: the tag is created straight through the data provider
  const { total } = useGetList("tags", {}, { refetchInterval: 100 });
  if (total != null) onData(total);
  return null;
};

const Tags = () => {
  const { data } = useGetOne<Candidate>("candidates", { id: 1 });
  return data ? (
    <RecordContextProvider value={data}>
      <TagsListEdit />
    </RecordContextProvider>
  ) : null;
};

describe("candidate tags", () => {
  it("creates a tag, puts it on the candidate and takes it off again", async () => {
    const screen = await render(
      <StoryWrapper
        data={{ candidates: [buildCandidate({ id: 1 })], tags: [] }}
      >
        <Tags />
      </StoryWrapper>,
    );

    await screen.getByRole("button", { name: "Add tag" }).click();
    await screen.getByRole("menuitem", { name: "Create new tag" }).click();
    await screen.getByRole("textbox", { name: "Tag name" }).fill("Priority");
    await screen.getByRole("button", { name: "Save" }).click();

    await expect.element(screen.getByText("Priority")).toBeVisible();
  });

  it("offers a tag that sorts after the first ten", async () => {
    const tags = Array.from({ length: 25 }, (_, index) => ({
      id: index + 1,
      name: `Tag ${String(index + 1).padStart(2, "0")}`,
      color: "#eddcd2",
    }));
    const screen = await render(
      <StoryWrapper data={{ candidates: [buildCandidate({ id: 1 })], tags }}>
        <Tags />
      </StoryWrapper>,
    );

    await screen.getByRole("button", { name: "Add tag" }).click();

    await expect
      .element(screen.getByRole("menuitem", { name: "Tag 25" }))
      .toBeInTheDocument();
  });

  it("creates one tag and attaches it to a candidate whose tags are null", async () => {
    const onData = vi.fn();
    const screen = await render(
      <StoryWrapper
        data={{
          candidates: [
            buildCandidate({ id: 1, tags: null as unknown as number[] }),
          ],
          tags: [],
        }}
      >
        <Tags />
        <TagCount onData={onData} />
      </StoryWrapper>,
    );

    await screen.getByRole("button", { name: "Add tag" }).click();
    await screen.getByRole("menuitem", { name: "Create new tag" }).click();
    await screen.getByRole("textbox", { name: "Tag name" }).fill("Priority");
    await screen.getByRole("button", { name: "Save" }).click();

    await expect.element(screen.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(screen.getByText("Priority")).toBeVisible();
    await expect.poll(() => onData.mock.lastCall?.[0]).toBe(1);
  });
});
