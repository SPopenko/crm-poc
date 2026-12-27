import {
  CoreAdminContext,
  memoryStore,
  TestMemoryRouter,
  type AuthProvider,
} from "ra-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { testI18nProvider } from "@/components/atomic-crm/providers/commons/i18nProvider";

import { SetPasswordPage } from "./set-password-page";

const renderPage = async (accounts: { email: string; signedInAs?: string }) => {
  // without the test runner's query string, which would be read for tokens
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}#/set-password?access_token=a&refresh_token=r`,
  );
  const authProvider = {
    getSetPasswordAccounts: vi.fn(async () => accounts),
    setPassword: vi.fn(async () => {}),
  };
  const screen = await render(
    <TestMemoryRouter>
      <CoreAdminContext
        authProvider={authProvider as unknown as AuthProvider}
        i18nProvider={testI18nProvider}
        store={memoryStore()}
      >
        <SetPasswordPage />
      </CoreAdminContext>
    </TestMemoryRouter>,
  );
  return { screen, authProvider };
};

const initialUrl = window.location.href;

afterEach(() => {
  window.history.replaceState(null, "", initialUrl);
});

describe("SetPasswordPage", () => {
  it("shows which account the password is for", async () => {
    const { screen } = await renderPage({ email: "new@x.test" });
    await expect.element(screen.getByText("new@x.test")).toBeVisible();
    expect(screen.container.querySelector("input")).not.toBeNull();
  });

  it("offers no password form for another account than the signed-in one", async () => {
    const { screen } = await renderPage({
      email: "b@x.test",
      signedInAs: "a@x.test",
    });
    await expect
      .element(screen.getByText(/you are signed in as a@x.test/))
      .toBeVisible();
    expect(screen.container.querySelector("input")).toBeNull();
  });
});
