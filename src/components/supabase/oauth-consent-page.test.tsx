import {
  CoreAdminContext,
  memoryStore,
  TestMemoryRouter,
  type AuthProvider,
} from "ra-core";
import { Route, Routes, useLocation } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { testI18nProvider } from "@/components/atomic-crm/providers/commons/i18nProvider";

import type * as consent from "./oauth-consent";
import { isFramed } from "./oauth-consent";
import { OAuthConsentPage } from "./oauth-consent-page";

// Vitest runs each test file inside a frame
vi.mock("./oauth-consent", async (importOriginal) => ({
  ...(await importOriginal<typeof consent>()),
  isFramed: vi.fn(() => false),
}));

const authorizationDetails = {
  authorization_id: "auth-123",
  redirect_uri: "http://localhost:9/callback",
  client: { id: "client-1", name: "Claude Code", uri: "", logo_uri: "" },
  user: { id: "user-1", email: "jane@example.com" },
  scope: "email",
};

const LoginSpy = () => {
  const { state } = useLocation();
  return (
    <p>
      Login page, next: {state?.nextPathname}
      {state?.nextSearch}
    </p>
  );
};

const renderConsentPage = (
  authProvider: Partial<AuthProvider>,
  authorizationId = "auth-123",
) =>
  render(
    <TestMemoryRouter
      initialEntries={[
        `/oauth/consent?authorization_id=${encodeURIComponent(authorizationId)}`,
      ]}
    >
      <CoreAdminContext
        authProvider={{
          login: () => Promise.resolve(),
          logout: () => Promise.resolve(),
          checkAuth: () => Promise.resolve(),
          checkError: () => Promise.resolve(),
          getPermissions: () => Promise.resolve(),
          ...authProvider,
        }}
        i18nProvider={testI18nProvider}
        store={memoryStore()}
      >
        <Routes>
          <Route path={OAuthConsentPage.path} element={<OAuthConsentPage />} />
          <Route path="/login" element={<LoginSpy />} />
        </Routes>
      </CoreAdminContext>
    </TestMemoryRouter>,
  );

describe("OAuthConsentPage", () => {
  afterEach(() => {
    history.replaceState(null, "", location.pathname + location.search);
  });

  it("shows the requesting client and the access it gets", async () => {
    const screen = await renderConsentPage({
      getAuthorizationDetails: () =>
        Promise.resolve({ data: authorizationDetails, error: null }),
    });

    await expect.element(screen.getByText("Claude Code")).toBeVisible();
    await expect
      .element(screen.getByText(/read and modify your data/))
      .toBeVisible();
  });

  it("sends anonymous users to the login page, then back to the consent page", async () => {
    const screen = await renderConsentPage({
      checkAuth: () => Promise.reject(),
    });

    await expect
      .element(
        screen.getByText(
          "Login page, next: /oauth/consent?authorization_id=auth-123",
        ),
      )
      .toBeVisible();
  });

  it("logs out and sends users to the login page when the server revoked their session", async () => {
    const logout = vi.fn(() => Promise.resolve());
    const sessionMissing = Object.assign(new Error("Auth session missing!"), {
      name: "AuthSessionMissingError",
    });
    const screen = await renderConsentPage({
      logout,
      getAuthorizationDetails: () =>
        Promise.resolve({ data: null, error: sessionMissing }),
    });

    await expect
      .element(
        screen.getByText(
          "Login page, next: /oauth/consent?authorization_id=auth-123",
        ),
      )
      .toBeVisible();
    expect(logout).toHaveBeenCalled();
  });

  it("redirects straight to the client when the user already consented", async () => {
    // A same-document URL: assigning it only changes the hash, so the test
    // page stays loaded
    const redirectUrl = `${location.href.split("#")[0]}#consented`;
    await renderConsentPage({
      getAuthorizationDetails: () =>
        Promise.resolve({ data: { redirect_url: redirectUrl }, error: null }),
    });

    await expect.poll(() => location.hash).toBe("#consented");
  });

  it("shows the error returned by the authorization server", async () => {
    const screen = await renderConsentPage({
      getAuthorizationDetails: () =>
        Promise.resolve({
          data: null,
          error: new Error("authorization request cannot be processed"),
        }),
    });

    await expect
      .element(screen.getByText("authorization request cannot be processed"))
      .toBeVisible();
  });

  it("shows where access goes and who is granting it, then enables Approve (FS-F29, FS-F28)", async () => {
    const approve = vi.fn(() =>
      Promise.resolve({ data: null, error: new Error("approved id seen") }),
    );
    const screen = await renderConsentPage({
      getAuthorizationDetails: () =>
        Promise.resolve({ data: authorizationDetails, error: null }),
      approveAuthorization: approve,
    });

    await expect.element(screen.getByText("localhost:9")).toBeVisible();
    await expect.element(screen.getByText(/Nobody has verified/)).toBeVisible();
    await expect.element(screen.getByText(/jane@example.com/)).toBeVisible();
    const button = screen.getByRole("button", { name: "Confirm" });
    await expect.element(button).toBeDisabled();
    await expect.element(button).toBeEnabled();
    // Another window took the focus: Approve goes off, then waits again
    window.dispatchEvent(new Event("blur"));
    await expect.element(button).toBeDisabled();
    window.dispatchEvent(new Event("focus"));
    await expect.element(button).toBeEnabled();
    (button.element() as HTMLButtonElement).click();
    await expect.element(screen.getByText("approved id seen")).toBeVisible();
    expect(approve).toHaveBeenCalledWith("auth-123");
  });

  it("does not present an app's own address as a website (scan F40)", async () => {
    const screen = await renderConsentPage({
      getAuthorizationDetails: () =>
        Promise.resolve({
          data: {
            ...authorizationDetails,
            redirect_uri: "evilapp://example.com/callback",
          },
          error: null,
        }),
    });

    await expect
      .element(screen.getByText(/app on this device \(evilapp:\)/))
      .toBeVisible();
    await expect
      .element(screen.getByText("example.com", { exact: true }))
      .not.toBeInTheDocument();
  });

  it("refuses an id that is not one the server issues (FS-F15)", async () => {
    const getDetails = vi.fn();
    const screen = await renderConsentPage(
      { getAuthorizationDetails: getDetails },
      "../../storage/v1/object/x",
    );

    await expect
      .element(screen.getByText(/invalid authorization_id/))
      .toBeVisible();
    expect(getDetails).not.toHaveBeenCalled();
  });

  it("offers no approval inside a frame (FS-F28)", async () => {
    vi.mocked(isFramed).mockReturnValueOnce(true);
    const screen = await renderConsentPage({});

    await expect.element(screen.getByText(/on its own/)).toBeVisible();
  });

  it("does not follow a redirect that would run a script (FS-F15)", async () => {
    const screen = await renderConsentPage({
      getAuthorizationDetails: () =>
        Promise.resolve({
          data: { redirect_url: "javascript:void 0" },
          error: null,
        }),
    });

    await expect
      .element(screen.getByText("Unsafe redirect address"))
      .toBeVisible();
  });
});
