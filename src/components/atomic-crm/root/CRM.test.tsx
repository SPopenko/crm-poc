import { render } from "vitest-browser-react";
import { vi } from "vitest";
import { memoryStore } from "ra-core";
import { MemoryRouter } from "react-router";

import { createCrmDb, createTestAuthProvider } from "@/test/StoryWrapper";
import { testI18nProvider } from "../providers/commons/i18nProvider";
import { createDataProvider } from "../providers/fakerest";
import { CRM } from "./CRM";

const renderApp = (authenticated: boolean, login = vi.fn()) =>
  render(
    <MemoryRouter>
      <CRM
        authProvider={{
          ...createTestAuthProvider(),
          checkAuth: async () => {
            if (!authenticated) throw new Error("signed out");
          },
          login,
        }}
        dataProvider={createDataProvider({ db: createCrmDb(), silent: true })}
        i18nProvider={testI18nProvider}
        store={memoryStore()}
        disableTelemetry
      />
    </MemoryRouter>,
  );

describe("application wiring", () => {
  beforeEach(() => localStorage.clear());

  it("sends a signed-out visitor to the sign-in form and signs in with it", async () => {
    const login = vi.fn().mockResolvedValue(undefined);
    const screen = await renderApp(false, login);

    await screen
      .getByRole("textbox", { name: "Email" })
      .fill("ann@agency.test");
    await screen
      .getByLabelText("Password", { exact: false })
      .fill("secret-password");
    await screen.getByRole("button", { name: "Sign in" }).click();

    await expect
      .poll(() => login.mock.calls[0]?.[0])
      .toEqual({ email: "ann@agency.test", password: "secret-password" });
  });

  it("shows the recruiting sections to a signed-in user", async () => {
    const screen = await renderApp(true);

    for (const name of ["Dashboard", "Vacancies", "Candidates", "Units"]) {
      await expect
        .element(screen.getByRole("link", { name, exact: true }))
        .toBeVisible();
    }
  });
});
