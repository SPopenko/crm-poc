import { useEffect } from "react";
import { useRefresh, type AuthProvider } from "ra-core";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { createCrmDb, StoryWrapper } from "@/test/StoryWrapper";

import { createDataProvider } from "../providers/fakerest/dataProvider";
import {
  useConfigurationContext,
  useConfigurationUpdater,
} from "../root/ConfigurationContext";
import { defaultConfiguration } from "../root/defaultConfiguration";
import { useConfigurationLoader } from "../root/useConfigurationLoader";
import { SettingsPage } from "./SettingsPage";

const createProvider = () =>
  createDataProvider({ db: createCrmDb(), silent: true });

const findInput = (value: string) =>
  [...document.querySelectorAll("input")].find(
    (input) => input.value === value && input.checkVisibility(),
  );

const getInput = async (value: string) => {
  await expect.poll(() => findInput(value)).toBeTruthy();
  return findInput(value)!;
};

const renderSettings = (
  provider: ReturnType<typeof createProvider>,
  extra: React.ReactNode = null,
  authProvider?: Partial<AuthProvider>,
) =>
  render(
    <StoryWrapper dataProvider={provider} authProvider={authProvider}>
      {extra}
      <SettingsPage />
    </StoryWrapper>,
  );

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("Settings: the stored configuration", () => {
  it("is neither shown nor read without the right to edit it", async () => {
    // Arrange
    const provider = createProvider();
    const read = vi.spyOn(provider, "getConfigurationRecord");

    // Act
    const screen = await renderSettings(provider, null, {
      canAccess: async () => false,
    });
    await pause(1000);

    // Assert
    expect(screen.getByRole("region", { name: "Pipeline" }).query()).toBeNull();
    expect(screen.getByRole("button", { name: /^save$/i }).query()).toBeNull();
    expect(read).not.toHaveBeenCalled();
  });

  it("keeps the edits when a refused save cannot read the stored values", async () => {
    // Arrange
    const real = createProvider();
    let isDown = false;
    const screen = await renderSettings({
      ...real,
      getConfigurationRecord: async () => {
        if (isDown) throw new Error("The network is down");
        return real.getConfigurationRecord();
      },
    });
    await userEvent.fill(await getInput("Send letter"), "Wrap-up");
    const { version } = await real.getConfigurationRecord();
    await real.updateConfiguration({ currency: "EUR" } as never, version);
    isDown = true;

    // Act
    await screen.getByRole("button", { name: /^save$/i }).click();

    // Assert
    await expect
      .element(screen.getByText("Failed to save configuration"))
      .toBeVisible();
    await pause(500);
    await getInput("Wrap-up");
  });

  it("keeps the branding given to the app on the first save", async () => {
    // Arrange: the app was started with its own title and currency
    const Branded = () => {
      const update = useConfigurationUpdater();
      const { title } = useConfigurationContext();
      useEffect(() => {
        update({ ...defaultConfiguration, title: "Own", currency: "UAH" });
      }, [update]);
      return title === "Own" ? <SettingsPage /> : null;
    };
    const provider = createProvider();
    const screen = await render(
      <StoryWrapper dataProvider={provider}>
        <Branded />
      </StoryWrapper>,
    );
    await userEvent.fill(await getInput("Send letter"), "Wrap-up");

    // Act
    await screen.getByRole("button", { name: /^save$/i }).click();

    // Assert
    await expect
      .poll(async () => (await provider.getConfigurationRecord()).config)
      .toMatchObject({
        title: "Own",
        currency: "UAH",
        lightModeLogo: defaultConfiguration.lightModeLogo,
        darkModeLogo: defaultConfiguration.darkModeLogo,
      });
  });

  it("is not put back by a read of the app's configuration started before a save", async () => {
    // Arrange: the second read of the app's configuration stays in flight
    const real = createProvider();
    let reads = 0;
    let answer: () => void = () => {};
    const stale = { ...defaultConfiguration, title: "Stale title" };
    const Loader = () => {
      useConfigurationLoader();
      const refresh = useRefresh();
      const { title } = useConfigurationContext();
      return (
        <>
          <button type="button" onClick={() => refresh()}>
            Refresh data
          </button>
          <output>{title}</output>
        </>
      );
    };
    const screen = await renderSettings(
      {
        ...real,
        getConfiguration: () =>
          ++reads === 1
            ? real.getConfiguration()
            : new Promise((resolve) => {
                answer = () => resolve(stale);
              }),
      },
      <Loader />,
    );
    await getInput("Send letter");
    await screen.getByRole("button", { name: "Refresh data" }).click();
    await expect.poll(() => reads).toBe(2);
    await userEvent.fill(await getInput("Send letter"), "Wrap-up");

    // Act
    await screen.getByRole("button", { name: /^save$/i }).click();
    await expect
      .element(screen.getByText("Configuration saved successfully"))
      .toBeVisible();
    answer();
    await pause(500);

    // Assert
    expect(screen.getByText("Stale title").query()).toBeNull();
  });
});
