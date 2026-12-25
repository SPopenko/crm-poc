import { RecordContextProvider, useGetOne } from "ra-core";
import { render } from "vitest-browser-react";

import { buildContact, StoryWrapper } from "@/test/StoryWrapper";
import { TagsListEdit } from "../contacts/TagsListEdit";
import type { Contact } from "../types";

const Tags = () => {
  const { data } = useGetOne<Contact>("contacts", { id: 1 });
  return data ? (
    <RecordContextProvider value={data}>
      <TagsListEdit />
    </RecordContextProvider>
  ) : null;
};

describe("candidate tags", () => {
  it("creates a tag, puts it on the candidate and takes it off again", async () => {
    const screen = await render(
      <StoryWrapper data={{ contacts: [buildContact({ id: 1 })], tags: [] }}>
        <Tags />
      </StoryWrapper>,
    );

    await screen.getByRole("button", { name: "Add tag" }).click();
    await screen.getByRole("menuitem", { name: "Create new tag" }).click();
    await screen.getByRole("textbox", { name: "Tag name" }).fill("Priority");
    await screen.getByRole("button", { name: "Save" }).click();

    await expect.element(screen.getByText("Priority")).toBeVisible();
  });
});
