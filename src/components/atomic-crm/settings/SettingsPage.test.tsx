import { useDataProvider, type DataProvider } from "ra-core";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { buildCandidate, StoryWrapper } from "@/test/StoryWrapper";

import { generatePipelines } from "../providers/fakerest/dataGenerator/pipelines";
import type { Db } from "../providers/fakerest/dataGenerator/types";
import type { ConfigurationContextValue } from "../root/ConfigurationContext";
import { SettingsPage } from "./SettingsPage";

const renderSettings = async (data: Record<string, unknown> = {}) => {
  let dataProvider: DataProvider | null = null;
  const DataProviderListener = () => {
    dataProvider = useDataProvider();
    return null;
  };
  const screen = await render(
    <StoryWrapper data={{ ...generatePipelines({} as Db), ...data }}>
      <SettingsPage />
      <DataProviderListener />
    </StoryWrapper>,
  );
  // Wait for the stored configuration to load into the form
  await expect.poll(() => findInput("Did not pass the tests")).toBeTruthy();
  const getStoredConfig = async () => {
    const { data } = await dataProvider!.getOne("configuration", { id: 1 });
    return data.config as ConfigurationContextValue;
  };
  return { screen, getStoredConfig, getProvider: () => dataProvider! };
};

type Screen = Awaited<ReturnType<typeof renderSettings>>["screen"];

/** The visible input showing this value, if any */
const findInput = (value: string) =>
  [...document.querySelectorAll("input")].find(
    (input) => input.value === value && input.checkVisibility(),
  );

const getInput = async (value: string) => {
  await expect.poll(() => findInput(value)).toBeTruthy();
  return findInput(value)!;
};

const section = (screen: Screen, name: string) =>
  screen.getByRole("region", { name });

const save = async (screen: Screen) => {
  await screen.getByRole("button", { name: /^save$/i }).click();
};

describe("SettingsPage", () => {
  it("shows one page with a side menu and every section", async () => {
    // Arrange
    const { screen } = await renderSettings();

    // Assert
    for (const name of [
      "Pipeline",
      "Candidates",
      "Units & vacancies",
      "Tasks",
      "Tags",
      "Recommendation letter",
    ]) {
      await expect.element(section(screen, name)).toBeInTheDocument();
      await expect
        .element(screen.getByRole("link", { name, exact: true }))
        .toBeInTheDocument();
    }
    expect(screen.getByRole("tab").query()).toBeNull();
    expect(findInput("Recruiting CRM")).toBeUndefined();
  });

  it("renames a decline reason and keeps its stored value", async () => {
    // Arrange
    const { screen, getStoredConfig } = await renderSettings();

    // Act
    await userEvent.fill(
      await getInput("Did not pass the tests"),
      "Failed the assessment",
    );
    await save(screen);

    // Assert
    await expect
      .poll(async () => (await getStoredConfig()).rejectionReasons?.[0])
      .toEqual({ value: "failed-tests", label: "Failed the assessment" });
  });

  it("adds a source with a slug value and reorders it to the top", async () => {
    // Arrange
    const { screen, getStoredConfig } = await renderSettings();
    const candidates = section(screen, "Candidates");
    await getInput("Public form");
    await expect
      .element(candidates.getByRole("button", { name: "Add" }).nth(1))
      .toBeVisible();
    const sourcesBefore = findInput("Public form")!
      .closest("ul")!
      .querySelectorAll("li").length;

    // Act: the second list of the section is the sources
    await candidates.getByRole("button", { name: "Add" }).nth(1).click();
    await expect
      .poll(
        () =>
          findInput("Public form")!.closest("ul")!.querySelectorAll("li")
            .length,
      )
      .toBe(sourcesBefore + 1);
    const items = [...findInput("Public form")!.closest("ul")!.children];
    const added = items.at(-1)!.querySelector("input")!;
    await userEvent.fill(added, "Hackathon");
    const moveUp = added
      .closest("li")!
      .querySelector<HTMLButtonElement>('button[aria-label="Move up"]')!;
    while (!moveUp.disabled) {
      await userEvent.click(moveUp);
    }
    await save(screen);

    // Assert
    await expect
      .poll(async () => (await getStoredConfig()).candidateSources?.[0])
      .toEqual({ value: "hackathon", label: "Hackathon" });
  });

  it("refuses to save a duplicate label", async () => {
    // Arrange
    const { screen, getStoredConfig } = await renderSettings();

    // Act
    await userEvent.fill(await getInput("Send letter"), "call");
    await save(screen);

    // Assert
    await expect
      .element(screen.getByText("This label is already in the list").first())
      .toBeVisible();
    expect((await getStoredConfig()).taskTypes).toBeUndefined();
  });

  it("locks Vacancy filled and the Interview task type: they can be renamed but not deleted", async () => {
    // Arrange
    const { screen } = await renderSettings();

    // Assert
    await expect
      .element(
        screen.getByRole("button", {
          name: "Delete Did not pass the tests",
        }),
      )
      .toBeVisible();
    expect(
      screen.getByRole("button", { name: "Delete Vacancy filled" }).query(),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Delete Interview" }).query(),
    ).toBeNull();
    expect((await getInput("Interview")).disabled).toBe(false);
  });

  it("warns before deleting a source still used by candidates", async () => {
    // Arrange
    const { screen, getStoredConfig } = await renderSettings({
      candidates: [
        buildCandidate({ id: 1, source: "referral" }),
        buildCandidate({ id: 2, source: "referral" }),
      ],
    });

    // Act
    await screen.getByRole("button", { name: "Delete Referral" }).click();

    // Assert
    await expect
      .element(
        screen.getByText("Used by 2 candidates — they keep the old value."),
      )
      .toBeVisible();
    await screen
      .getByRole("dialog")
      .getByRole("button", { name: "Delete" })
      .click();
    await save(screen);
    await expect
      .poll(async () =>
        (await getStoredConfig()).candidateSources?.map(({ value }) => value),
      )
      .not.toContain("referral");
  });

  it("deletes an unused value without asking", async () => {
    // Arrange
    const { screen } = await renderSettings();
    await getInput("CSV import");

    // Act
    await screen.getByRole("button", { name: "Delete CSV import" }).click();

    // Assert
    await expect.poll(() => findInput("CSV import")).toBeUndefined();
    expect(screen.getByRole("dialog").query()).toBeNull();
  });

  it("renames a tag from Settings through the Edit dialog", async () => {
    // Arrange
    const { screen } = await renderSettings({
      tags: [{ id: 1, name: "networking", color: "#bcd4e6" }],
    });
    await screen.getByRole("button", { name: "Edit" }).click();

    // Act
    const dialog = screen.getByRole("dialog", { name: "Edit tag" });
    await dialog.getByLabelText("Tag name").fill("remote-work");
    await dialog.getByRole("button", { name: "Save" }).click();

    // Assert
    await expect.element(screen.getByText("remote-work")).toBeVisible();
    expect(screen.getByText("networking").query()).toBeNull();
  });

  it("offers no fee, currency or guarantee settings", async () => {
    // Arrange
    const { screen } = await renderSettings();

    // Assert
    expect(screen.getByLabelText(/Default fee/).query()).toBeNull();
    expect(screen.getByText("Currency").query()).toBeNull();
    expect(screen.getByLabelText(/Guarantee/).query()).toBeNull();
  });

  it("Cancel reverts unsaved edits", async () => {
    // Arrange
    const { screen } = await renderSettings();
    await userEvent.fill(await getInput("Send letter"), "Wrap-up");

    // Act
    await screen.getByRole("button", { name: "Cancel" }).click();

    // Assert
    await getInput("Send letter");
    expect(findInput("Wrap-up")).toBeUndefined();
  });

  it("resets the lists to defaults after confirmation", async () => {
    // Arrange
    const { screen } = await renderSettings();
    await getInput("Check documents");
    await screen
      .getByRole("button", { name: "Delete Check documents" })
      .click();
    await expect.poll(() => findInput("Check documents")).toBeUndefined();

    // Act
    await screen.getByRole("button", { name: "Reset to Defaults" }).click();
    await screen.getByRole("button", { name: "Confirm" }).click();

    // Assert
    await getInput("Check documents");
  });

  describe("pipeline stages", () => {
    const stageNames = (screen: Screen) =>
      [
        ...section(screen, "Pipeline")
          .element()
          .querySelectorAll<HTMLInputElement>(
            'ol input[aria-label^="Name of stage"]',
          ),
      ].map((input) => input.value);

    it("keeps Applied, Recommended and Declined fixed", async () => {
      // Arrange
      const { screen } = await renderSettings();
      await getInput("Applied");

      // Assert: the first stage and the two closing stages cannot be deleted
      expect(stageNames(screen).at(0)).toBe("Applied");
      for (const name of ["Applied", "Recommended", "Declined"]) {
        await expect
          .element(screen.getByRole("button", { name: `Delete ${name}` }))
          .toBeDisabled();
      }
    });

    it("adds a stage before Recommended and saves it with the page Save", async () => {
      // Arrange
      const { screen, getProvider } = await renderSettings();
      await screen.getByRole("button", { name: "Add stage" }).click();
      const nameInputs = () =>
        document.querySelectorAll<HTMLInputElement>(
          'ol input[aria-label^="Name of stage"]',
        );
      await userEvent.fill(
        nameInputs()[stageNames(screen).indexOf("")],
        "Medical check",
      );
      expect(stageNames(screen).at(-3)).toBe("Medical check");

      // Act
      await save(screen);

      // Assert
      await expect
        .poll(async () => {
          const { data } = await getProvider().getList("pipeline_stages", {
            filter: {},
            pagination: { page: 1, perPage: 100 },
            sort: { field: "position", order: "ASC" },
          });
          return data
            .filter((stage) => stage.pipeline_id === 1)
            .map((stage) => stage.name);
        })
        .toContain("Medical check");
    });

    it("refuses to save a stage without a name", async () => {
      // Arrange
      const { screen, getStoredConfig } = await renderSettings();
      await screen.getByRole("button", { name: "Add stage" }).click();
      await userEvent.fill(await getInput("Did not pass the tests"), "Edited");

      // Act
      await save(screen);

      // Assert
      await expect
        .element(screen.getByText("Every stage needs a name."))
        .toBeVisible();
      expect((await getStoredConfig()).rejectionReasons).toBeUndefined();
    });
  });
});
