import { RecordContextProvider, ResourceContextProvider } from "ra-core";
import { focusManager } from "@tanstack/react-query";
import { render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";

import { buildCandidate, createCrmDb, StoryWrapper } from "@/test/StoryWrapper";
import { createDataProvider } from "../providers/fakerest";
import { CandidateMergeButton } from "./CandidateMergeButton";

const current = buildCandidate({ id: 1 });
const match = buildCandidate({
  id: 2,
  first_name: "Bea",
  last_name: "Match",
  candidate_code: "UA-000002-1",
});
const other = buildCandidate({
  id: 3,
  first_name: "Cid",
  last_name: "Other",
  email_jsonb: [{ email: "cid@example.com", type: "Work" }],
});

/** The merge dialog on the first candidate, with a controllable duplicate lookup */
const setup = async () => {
  const provider = createDataProvider({
    db: createCrmDb({ candidates: [current, match, other] }),
    silent: true,
  });
  const lookup = { release: () => {}, runs: 0, hidden: false };
  const released = new Promise<void>((resolve) => {
    lookup.release = resolve;
  });
  const mergeCandidates = vi.fn().mockResolvedValue(undefined);
  const screen = await render(
    <StoryWrapper
      silent
      dataProvider={{
        ...provider,
        mergeCandidates,
        getList: async (resource: string, params: any) => {
          const result = await provider.getList(resource, params);
          // the duplicate lookup is the only one that reads 1000 candidates
          if (resource !== "candidates" || params.pagination.perPage !== 1000) {
            return result;
          }
          await released;
          lookup.runs++;
          return lookup.hidden
            ? { data: [], total: 0 }
            : (result as typeof result);
        },
      }}
    >
      <ResourceContextProvider value="candidates">
        <RecordContextProvider value={current}>
          <CandidateMergeButton />
        </RecordContextProvider>
      </ResourceContextProvider>
    </StoryWrapper>,
  );
  const open = () =>
    screen.getByRole("button", { name: "Merge with a duplicate" }).click();
  const dialog = screen.getByRole("dialog");
  const picker = dialog.getByRole("combobox");
  const mergeButton = dialog.getByRole("button", {
    name: "Merge",
    exact: true,
  });
  const pick = async (name: RegExp) => {
    await picker.click();
    await screen.getByRole("option", { name }).click();
  };
  await open();
  return {
    screen,
    dialog,
    picker,
    mergeButton,
    pick,
    open,
    lookup,
    mergeCandidates,
  };
};

describe("CandidateMergeButton", () => {
  it("keeps the candidate picked while the lookup was loading", async () => {
    const { picker, mergeButton, pick, lookup, mergeCandidates } =
      await setup();
    await pick(/Cid Other/);

    lookup.release();
    await expect.poll(() => lookup.runs).toBe(1);

    await expect
      .poll(() => picker.element().textContent)
      .toContain("Cid Other");
    await mergeButton.click();
    await expect
      .poll(() => mergeCandidates.mock.calls)
      .toEqual([[current.id, other.id]]);
  });

  it("suggests the first match when nothing is picked", async () => {
    const { picker, mergeButton, lookup, mergeCandidates } = await setup();

    lookup.release();

    await expect
      .poll(() => picker.element().textContent)
      .toContain("Bea Match");
    await mergeButton.click();
    await expect
      .poll(() => mergeCandidates.mock.calls)
      .toEqual([[current.id, match.id]]);
  });

  it("keeps the picked candidate when the lookup returns changed data", async () => {
    const { picker, pick, lookup } = await setup();
    lookup.release();
    await expect
      .poll(() => picker.element().textContent)
      .toContain("Bea Match");
    await pick(/Cid Other/);

    lookup.hidden = true;
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    await expect.poll(() => lookup.runs).toBe(2);
    focusManager.setFocused(undefined);

    await expect
      .poll(() => picker.element().textContent)
      .toContain("Cid Other");
  });

  it("shows and merges into the same record after reopening", async () => {
    const { dialog, picker, mergeButton, pick, open, lookup, mergeCandidates } =
      await setup();
    lookup.release();
    await expect
      .poll(() => picker.element().textContent)
      .toContain("Bea Match");
    await pick(/Cid Other/);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect.element(dialog).not.toBeInTheDocument();

    await open();

    await expect
      .poll(() => picker.element().textContent)
      .toContain("Bea Match");
    await mergeButton.click();
    await expect
      .poll(() => mergeCandidates.mock.calls)
      .toEqual([[current.id, match.id]]);
  });

  it("names the record that will be kept, following the picker", async () => {
    const { dialog, pick, lookup } = await setup();
    lookup.release();
    await expect
      .poll(() => dialog.element().textContent)
      .toContain("All data moves to Bea Match (UA-000002-1).");

    await pick(/Cid Other/);

    await expect
      .poll(() => dialog.element().textContent)
      .toContain("All data moves to Cid Other.");
  });

  it("stays open while the merge is running", async () => {
    const { dialog, mergeButton, pick, lookup, mergeCandidates } =
      await setup();
    mergeCandidates.mockReturnValue(new Promise(() => {}));
    lookup.release();
    await pick(/Cid Other/);
    await mergeButton.click();
    await expect.poll(() => mergeCandidates.mock.calls.length).toBe(1);

    await userEvent.keyboard("{Escape}");

    await expect.element(dialog).toBeVisible();
  });
});
