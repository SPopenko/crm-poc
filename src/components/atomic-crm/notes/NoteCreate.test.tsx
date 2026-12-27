import { render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { ListBase, ShowBase } from "ra-core";

import { buildCandidate, createCrmDb, StoryWrapper } from "@/test/StoryWrapper";
import { createDataProvider } from "../providers/fakerest";
import { NoteCreate } from "./NoteCreate";

const setup = async (initialStatus = "open-to-offers") => {
  const provider = createDataProvider({
    db: createCrmDb({
      candidates: [buildCandidate({ id: 1, status: initialStatus })],
    }),
    silent: true,
  });
  const screen = await render(
    <StoryWrapper silent dataProvider={provider}>
      <ShowBase resource="candidates" id={1}>
        <ListBase resource="candidate_notes">
          <NoteCreate reference="candidates" showStatus />
        </ListBase>
      </ShowBase>
    </StoryWrapper>,
  );
  await screen.getByRole("button", { name: "Show options" }).click();
  const statusInput = screen.getByRole("combobox", { name: /status/i });
  if (initialStatus) {
    await expect.element(statusInput).toMatchTextContent("Open to offers");
  }

  const getCandidate = async () =>
    (await provider.getOne("candidates", { id: 1 })).data;
  const changeElsewhere = async (status: string) =>
    provider.update("candidates", {
      id: 1,
      data: { status },
      previousData: await getCandidate(),
    });
  const pickStatus = async (name: string) => {
    await statusInput.click();
    await screen.getByRole("option", { name: new RegExp(name) }).click();
  };
  /** Saves a note and waits for the candidate update that follows it */
  const saveNote = async () => {
    const before = (await getCandidate()).last_seen;
    await screen.getByPlaceholder("Add a note").fill("Met at the fair");
    await screen.getByRole("button", { name: "Add this note" }).click();
    await expect
      .poll(async () => (await getCandidate()).last_seen)
      .not.toBe(before);
    await expect.element(screen.getByPlaceholder("Add a note")).toHaveValue("");
  };
  return {
    statusInput,
    getCandidate,
    changeElsewhere,
    pickStatus,
    saveNote,
  };
};

describe("NoteCreate candidate status", () => {
  beforeAll(() => {
    page.viewport(1280, 900);
  });

  it("keeps a status changed elsewhere when the status field is untouched", async () => {
    const { getCandidate, changeElsewhere, saveNote } = await setup();
    await changeElsewhere("not-looking");

    await saveNote();

    expect((await getCandidate()).status).toBe("not-looking");
  });

  it("does not clear a status set elsewhere on a candidate loaded without one", async () => {
    const { getCandidate, changeElsewhere, saveNote } = await setup("");
    await changeElsewhere("new");

    await saveNote();

    expect((await getCandidate()).status).toBe("new");
  });

  it("writes a status the recruiter picked, but not again with the next note", async () => {
    const { getCandidate, changeElsewhere, pickStatus, saveNote } =
      await setup();
    await pickStatus("Not looking");

    await saveNote();
    expect((await getCandidate()).status).toBe("not-looking");

    await changeElsewhere("new");
    await saveNote();

    expect((await getCandidate()).status).toBe("new");
  });

  it("writes a status picked after the form refreshed to a newer one", async () => {
    const { statusInput, getCandidate, changeElsewhere, pickStatus, saveNote } =
      await setup();
    await changeElsewhere("not-looking");
    await saveNote();
    await expect.element(statusInput).toMatchTextContent("Not looking");

    await pickStatus("Open to offers");
    await saveNote();

    expect((await getCandidate()).status).toBe("open-to-offers");
  });

  it("drops a picked but unsaved status when another candidate is shown", async () => {
    const provider = createDataProvider({
      db: createCrmDb({
        candidates: [
          buildCandidate({ id: 1, status: "open-to-offers" }),
          buildCandidate({ id: 2, status: "new" }),
        ],
      }),
      silent: true,
    });
    const view = (id: number) => (
      <StoryWrapper silent dataProvider={provider}>
        <ShowBase resource="candidates" id={id}>
          <ListBase resource="candidate_notes">
            <NoteCreate reference="candidates" showStatus />
          </ListBase>
        </ShowBase>
      </StoryWrapper>
    );
    const screen = await render(view(1));
    await screen.getByRole("button", { name: "Show options" }).click();
    const statusInput = screen.getByRole("combobox", { name: /status/i });
    await expect.element(statusInput).toMatchTextContent("Open to offers");
    await statusInput.click();
    await screen.getByRole("option", { name: /Not looking/ }).click();

    await screen.rerender(view(2));

    // the second candidate starts with a fresh, collapsed form
    await screen.getByRole("button", { name: "Show options" }).click();
    await expect.element(statusInput).toMatchTextContent("New");
  });
});
