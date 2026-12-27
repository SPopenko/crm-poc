import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NAVIGATE_FALLBACK_DENYLIST } from "./serviceWorkerRoutes.ts";

const isLeftToServer = (address: string) => {
  const { pathname, search } = new URL(address, "https://acme.github.io");
  return NAVIGATE_FALLBACK_DENYLIST.some((pattern) =>
    pattern.test(pathname + search),
  );
};

describe("navigations of the service worker", () => {
  it("is what vite.config.ts gives to the service worker", () => {
    const config = readFileSync(
      new URL("../vite.config.ts", import.meta.url),
      "utf8",
    );

    expect(config).toContain(
      "navigateFallbackDenylist: NAVIGATE_FALLBACK_DENYLIST,",
    );
  });

  it.each([
    "/crm/doc",
    "/crm/doc/",
    "/crm/doc?lang=en",
    "/crm/doc/?lang=en",
    "/crm/doc/users/candidates/",
    "/crm/doc/index.html?x=1",
    "/doc/",
  ])("leaves %s to the server", (address) => {
    expect(isLeftToServer(address)).toBe(true);
  });

  it.each([
    "/crm/",
    "/crm/index.html",
    "/crm/?from=/doc/",
    "/crm/index.html?page=doc",
    "/crm/docs",
    "/crm/auth-callback.html",
  ])("answers %s with the app", (address) => {
    expect(isLeftToServer(address)).toBe(false);
  });
});
