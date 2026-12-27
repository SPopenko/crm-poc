import { useRefresh, type DataProvider } from "ra-core";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { createCrmDb, StoryWrapper } from "@/test/StoryWrapper";

import { createDataProvider } from "../providers/fakerest/dataProvider";
import type { Db } from "../providers/fakerest/dataGenerator/types";
import type { Pipeline, PipelineStage } from "../types";
import { SettingsPage } from "./SettingsPage";

/** The demo provider, with switches to make some of its requests fail */
const createFlakyProvider = (db: Partial<Db> = {}) => {
  const real = createDataProvider({ db: createCrmDb(db), silent: true });
  const failing = new Set<string>();
  /** Requests failing only the next time they are made */
  const failingOnce = new Set<string>();
  const writes: string[] = [];
  let delay = 0;

  const request = async (method: string, resource: string) => {
    const key = `${method} ${resource}`;
    if (failingOnce.delete(key) || failing.has(key)) {
      throw new Error("The network is down");
    }
    if (method !== "getList") {
      writes.push(key);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  };
  const wrap =
    (method: "getList" | "create" | "delete") =>
    async (resource: string, params: any) => {
      await request(method, resource);
      return (real[method] as any)(resource, params);
    };
  const provider = {
    ...real,
    getList: wrap("getList"),
    create: wrap("create"),
    delete: wrap("delete"),
  } as typeof real;

  return {
    real,
    provider,
    failing,
    failingOnce,
    writes,
    slowDown: (ms: number) => {
      delay = ms;
    },
  };
};

const RefreshData = () => {
  const refresh = useRefresh();
  return (
    <button type="button" onClick={() => refresh()}>
      Refresh data
    </button>
  );
};

const renderSettings = async (
  flaky: ReturnType<typeof createFlakyProvider>,
) => {
  const screen = await render(
    <StoryWrapper dataProvider={flaky.provider}>
      <RefreshData />
      <SettingsPage />
    </StoryWrapper>,
  );
  await expect.poll(() => stageNames().length).toBeGreaterThan(0);
  return screen;
};

type Screen = Awaited<ReturnType<typeof renderSettings>>;

const nameInputs = () => [
  ...document.querySelectorAll<HTMLInputElement>(
    'ol input[aria-label^="Name of stage"]',
  ),
];
const stageNames = () => nameInputs().map((input) => input.value);

const addStage = async (screen: Screen, name: string) => {
  await screen.getByRole("button", { name: "Add stage" }).click();
  await expect.poll(() => stageNames().indexOf("")).toBeGreaterThan(0);
  await userEvent.fill(nameInputs()[stageNames().indexOf("")], name);
};

const save = (screen: Screen) =>
  screen.getByRole("button", { name: /^save$/i }).click();

/**
 * Saves until this holds: a save made while the failed reload is still being
 * retried is ignored.
 */
const saveUntil = async (screen: Screen, isDone: () => Promise<boolean>) =>
  expect
    .poll(
      async () => {
        await save(screen);
        return isDone();
      },
      { timeout: 30_000, interval: 1000 },
    )
    .toBe(true);

const list = async <T extends { id: number | string }>(
  provider: DataProvider,
  resource: string,
) =>
  (
    await provider.getList<T>(resource, {
      filter: {},
      pagination: { page: 1, perPage: 100 },
      sort: { field: "id", order: "ASC" },
    })
  ).data;

const storedStages = async (provider: DataProvider) =>
  (await list<PipelineStage>(provider, "pipeline_stages")).map(
    ({ name }) => name,
  );

const count = (names: string[], name: string) =>
  names.filter((other) => other === name).length;

const addAndDeleteWithFailingDelete = async (
  flaky: ReturnType<typeof createFlakyProvider>,
  screen: Screen,
) => {
  await addStage(screen, "Medical check");
  await screen.getByRole("button", { name: "Delete Tests" }).click();
  flaky.failingOnce.add("delete pipeline_stages");
  await save(screen);
  await expect
    .element(screen.getByText("The network is down").first())
    .toBeVisible();
};

// A failing read is retried with a growing delay before the next save is taken
describe("Settings: retrying a failed stage save", { timeout: 60_000 }, () => {
  it("creates a new stage once and lists the stored stages again", async () => {
    // Arrange
    const flaky = createFlakyProvider();
    const screen = await renderSettings(flaky);

    // Act
    await addAndDeleteWithFailingDelete(flaky, screen);

    // Assert: the stage whose deletion failed is back
    await expect.poll(stageNames).toContain("Tests");
    expect(count(stageNames(), "Medical check")).toBe(1);

    // Act: delete it again
    await screen.getByRole("button", { name: "Delete Tests" }).click();
    await save(screen);

    // Assert
    await expect
      .poll(async () => storedStages(flaky.real))
      .not.toContain("Tests");
    expect(count(await storedStages(flaky.real), "Medical check")).toBe(1);
  });

  it("creates a new stage once when the reload fails too", async () => {
    // Arrange
    const flaky = createFlakyProvider();
    const screen = await renderSettings(flaky);
    flaky.failing.add("getList pipeline_stages");

    // Act
    await addAndDeleteWithFailingDelete(flaky, screen);

    // Assert
    await saveUntil(
      screen,
      async () => !(await storedStages(flaky.real)).includes("Tests"),
    );
    expect(count(await storedStages(flaky.real), "Medical check")).toBe(1);
  });

  it("creates neither the pipeline nor a stage twice on a first setup", async () => {
    // Arrange
    const flaky = createFlakyProvider({ pipelines: [], pipeline_stages: [] });
    const screen = await renderSettings(flaky);
    flaky.failing.add("getList pipeline_stages");
    flaky.failing.add("getList pipelines");
    flaky.failingOnce.add("create pipeline_stages");

    // Act: the pipeline is created, its first stage is not; then a later stage fails
    await save(screen);
    await expect
      .element(screen.getByText("The network is down").first())
      .toBeVisible();

    // Assert
    await saveUntil(
      screen,
      async () => (await storedStages(flaky.real)).length === 5,
    );
    expect(new Set(await storedStages(flaky.real)).size).toBe(5);
    expect(await list<Pipeline>(flaky.real, "pipelines")).toHaveLength(1);
  });

  it("sends the stage changes once on a double click", async () => {
    // Arrange
    const flaky = createFlakyProvider();
    const screen = await renderSettings(flaky);
    await addStage(screen, "Medical check");
    flaky.slowDown(1000);

    // Act
    await save(screen);
    await save(screen);

    // Assert
    await expect.poll(() => flaky.writes.length).toBeGreaterThan(0);
    // long enough for a second create to have been sent
    await new Promise((resolve) => setTimeout(resolve, 1500));
    expect(flaky.writes).toEqual(["create pipeline_stages"]);
  });

  it("warns when stages changed elsewhere reload over unsaved stage edits", async () => {
    // Arrange
    const flaky = createFlakyProvider();
    const screen = await renderSettings(flaky);
    const warning = screen.getByText(/stages were changed elsewhere/i);

    // Act: an own save
    await addStage(screen, "Medical check");
    await save(screen);
    await expect
      .element(screen.getByText("Pipeline saved"))
      .toBeInTheDocument();

    // Assert
    expect(warning.query()).toBeNull();

    // Act: someone else adds a stage while there are edits here
    await addStage(screen, "Draft only");
    await flaky.real.create("pipeline_stages", {
      data: {
        pipeline_id: 1,
        name: "From elsewhere",
        kind: "in_progress",
        position: 3,
      },
    });
    await screen.getByRole("button", { name: "Refresh data" }).click();

    // Assert
    await expect.element(warning).toBeVisible();
    await expect.poll(stageNames).toContain("From elsewhere");
    expect(stageNames()).not.toContain("Draft only");
  });
});
