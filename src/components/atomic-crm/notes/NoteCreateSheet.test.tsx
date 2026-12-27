import { render } from "vitest-browser-react";
import { page } from "vitest/browser";
import type { Identifier } from "ra-core";

import { buildCandidate, createCrmDb, StoryWrapper } from "@/test/StoryWrapper";
import { createDataProvider } from "../providers/fakerest";
import { NoteCreateSheet } from "./NoteCreateSheet";

const setup = async (candidateId?: Identifier) => {
  const provider = createDataProvider({
    db: createCrmDb({
      candidates: [
        buildCandidate({
          id: 1,
          first_name: "Ada",
          last_name: "Lovelace",
          status: "actively-looking",
        }),
      ],
    }),
    silent: true,
  });
  const create = provider.create;
  const screen = await render(
    <StoryWrapper
      silent
      dataProvider={{
        ...provider,
        // PostgREST returns null for a column the insert did not set
        create: async (resource: string, params: any) => {
          const result = await create(resource, params);
          return {
            data: { ...result.data, status: result.data.status ?? null },
          } as any;
        },
      }}
    >
      <NoteCreateSheet
        open
        onOpenChange={() => {}}
        candidate_id={candidateId}
      />
    </StoryWrapper>,
  );
  const saveNote = async () => {
    await screen.getByPlaceholder("Add a note").fill("Met at the fair");
    await screen.getByRole("button", { name: /^save$/i }).click();
  };
  const getCandidate = async () =>
    (await provider.getOne("candidates", { id: 1 })).data;
  return { screen, provider, saveNote, getCandidate };
};

describe("NoteCreateSheet", () => {
  beforeAll(() => {
    page.viewport(375, 667);
  });

  it("keeps the candidate status when the candidate is picked in the sheet", async () => {
    const { screen, saveNote, getCandidate } = await setup();
    await screen.getByRole("combobox").click();
    await screen.getByRole("option", { name: /Ada Lovelace/ }).click();

    await saveNote();

    await expect
      .poll(async () => (await getCandidate()).last_seen)
      .not.toBe("2025-01-02T10:00:00.000Z");
    expect((await getCandidate()).status).toBe("actively-looking");
  });

  it("keeps a status changed elsewhere after the sheet was opened", async () => {
    const { screen, provider, saveNote, getCandidate } = await setup(1);
    await expect.element(screen.getByText(/Ada Lovelace/)).toBeVisible();
    const previousData = await getCandidate();
    await provider.update("candidates", {
      id: 1,
      data: { status: "not-looking" },
      previousData,
    });
    const before = (await getCandidate()).last_seen;

    await saveNote();

    await expect
      .poll(async () => (await getCandidate()).last_seen)
      .not.toBe(before);
    expect((await getCandidate()).status).toBe("not-looking");
  });
});
