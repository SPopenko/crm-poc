import { QueryClient } from "@tanstack/react-query";
import { CoreAdminContext } from "ra-core";
import { MemoryRouter, Route, Routes } from "react-router";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { testI18nProvider } from "../providers/commons/i18nProvider";
import { SignupPage } from "./SignupPage";

const renderSignup = (isInitialized: () => Promise<boolean>) =>
  render(
    <MemoryRouter initialEntries={[SignupPage.path]}>
      <CoreAdminContext
        dataProvider={{ isInitialized } as any}
        i18nProvider={testI18nProvider}
        queryClient={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <Routes>
          <Route path={SignupPage.path} element={<SignupPage />} />
          <Route path="/login" element={<p>Login page</p>} />
        </Routes>
      </CoreAdminContext>
    </MemoryRouter>,
  );

describe("SignupPage", () => {
  it("shows the sign-up form on a new installation", async () => {
    const screen = await renderSignup(async () => false);

    await expect
      .element(screen.getByRole("button", { name: "Create account" }))
      .toBeInTheDocument();
  });

  it("leads to the login page when the request fails", async () => {
    const screen = await renderSignup(async () => {
      throw new Error("Failed to fetch");
    });

    await expect.element(screen.getByText("Login page")).toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: "Create account" }))
      .not.toBeInTheDocument();
  });
});
