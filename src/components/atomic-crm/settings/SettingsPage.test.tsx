import { useDataProvider, type DataProvider } from "ra-core";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { buildContact, StoryWrapper } from "@/test/StoryWrapper";

import type { ConfigurationContextValue } from "../root/ConfigurationContext";
import { SettingsPage } from "./SettingsPage";

const renderSettings = async (data: Record<string, unknown> = {}) => {
  let dataProvider: DataProvider | null = null;
  const DataProviderListener = () => {
    dataProvider = useDataProvider();
    return null;
  };
  const screen = await render(
    <StoryWrapper data={data}>
      <SettingsPage />
      <DataProviderListener />
    </StoryWrapper>,
  );
  // Wait for the stored configuration to load into the form
  await expect.poll(() => findInput("Recruiting CRM")).toBeTruthy();
  const getStoredConfig = async () => {
    const { data } = await dataProvider!.getOne("configuration", { id: 1 });
    return data.config as ConfigurationContextValue;
  };
  return { screen, getStoredConfig };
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

const visibleTextInputs = () =>
  [...document.querySelectorAll<HTMLInputElement>("input")].filter(
    (input) => input.type === "text" && input.checkVisibility(),
  );

const openTab = async (screen: Screen, name: string) => {
  await screen.getByRole("tab", { name }).click();
  await expect
    .element(screen.getByRole("tab", { name }))
    .toHaveAttribute("aria-selected", "true");
};

const save = async (screen: Screen) => {
  await screen.getByRole("button", { name: /^save$/i }).click();
};

describe("SettingsPage", () => {
  it("renames a rejection reason and keeps its stored value", async () => {
    // Arrange
    const { screen, getStoredConfig } = await renderSettings();
    await openTab(screen, "Candidates");

    // Act
    await userEvent.fill(await getInput("Not qualified"), "Skills mismatch");
    await save(screen);

    // Assert
    await expect
      .poll(async () => (await getStoredConfig()).rejectionReasons?.[0])
      .toEqual({ value: "not-qualified", label: "Skills mismatch" });
  });

  it("adds a source with a slug value and reorders it to the top", async () => {
    // Arrange
    const { screen, getStoredConfig } = await renderSettings();
    await openTab(screen, "Candidates");
    // Wait until the whole tab is rendered before counting its inputs
    await getInput("Created by mistake");
    const before = visibleTextInputs();

    // Act: the second list of the tab is the sources
    await screen.getByRole("button", { name: "Add" }).nth(1).click();
    await expect.poll(() => visibleTextInputs().length).toBe(before.length + 1);
    const added = visibleTextInputs().find((input) => !before.includes(input))!;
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
    await openTab(screen, "Activity");

    // Act
    await userEvent.fill(await getInput("Send letter"), "call");
    await save(screen);

    // Assert
    await expect
      .element(screen.getByText("This label is already in the list").first())
      .toBeVisible();
    expect((await getStoredConfig()).taskTypes).toBeUndefined();
  });

  it("locks Vacancy filled: it can be renamed but has no delete button", async () => {
    // Arrange
    const { screen } = await renderSettings();

    // Act
    await openTab(screen, "Candidates");

    // Assert
    await expect
      .element(screen.getByRole("button", { name: "Delete Not qualified" }))
      .toBeVisible();
    expect(
      screen.getByRole("button", { name: "Delete Vacancy filled" }).query(),
    ).toBeNull();
    expect((await getInput("Vacancy filled")).disabled).toBe(false);
  });

  it("warns before deleting a source still used by candidates", async () => {
    // Arrange
    const { screen, getStoredConfig } = await renderSettings({
      contacts: [
        buildContact({ id: 1, source: "referral" }),
        buildContact({ id: 2, source: "referral" }),
      ],
    });
    await openTab(screen, "Candidates");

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
    await openTab(screen, "Candidates");
    await getInput("Event");

    // Act
    await screen.getByRole("button", { name: "Delete Event" }).click();

    // Assert
    await expect.poll(() => findInput("Event")).toBeUndefined();
    expect(screen.getByRole("dialog").query()).toBeNull();
  });

  it("refuses an invalid fee % or fractional guarantee days", async () => {
    // Arrange
    const { screen, getStoredConfig } = await renderSettings();
    await openTab(screen, "Clients & placements");

    // Act
    await screen.getByLabelText(/Default fee %/).fill("120");
    await screen.getByLabelText(/Guarantee period/).fill("45.5");
    await save(screen);

    // Assert
    await expect
      .element(screen.getByText("Enter a whole number of days"))
      .toBeVisible();
    expect((await getStoredConfig()).defaultFeePercent).toBeUndefined();
  });

  it("persists the default fee % and guarantee days", async () => {
    // Arrange
    const { screen, getStoredConfig } = await renderSettings();
    await openTab(screen, "Clients & placements");

    // Act
    await screen.getByLabelText(/Default fee %/).fill("25");
    await screen.getByLabelText(/Guarantee period/).fill("60");
    await save(screen);

    // Assert
    await expect
      .poll(async () => {
        const config = await getStoredConfig();
        return [config.defaultFeePercent, config.guaranteeDays];
      })
      .toEqual([25, 60]);
  });

  it("Cancel reverts unsaved edits", async () => {
    // Arrange
    const { screen } = await renderSettings();
    await openTab(screen, "Activity");
    await userEvent.fill(await getInput("Send letter"), "Wrap-up");

    // Act
    await screen.getByRole("button", { name: "Cancel" }).click();

    // Assert
    await getInput("Send letter");
    expect(findInput("Wrap-up")).toBeUndefined();
  });

  it("resets a tab to defaults after confirmation", async () => {
    // Arrange
    const { screen } = await renderSettings();
    await openTab(screen, "Activity");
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
});
