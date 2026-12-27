import { render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useIsMobile } from "./use-mobile";

const Layout = () => <p>{useIsMobile() ? "mobile" : "desktop"}</p>;

/** A device with this primary pointer and screen, in a 844x390 window */
const renderOnDevice = async (
  isCoarse: boolean,
  [width, height]: [number, number],
) => {
  await page.viewport(844, 390);
  const matchMedia = window.matchMedia.bind(window);
  vi.spyOn(window, "matchMedia").mockImplementation((query) =>
    query === "(pointer: coarse)"
      ? ({ ...matchMedia(query), matches: isCoarse } as MediaQueryList)
      : matchMedia(query),
  );
  vi.spyOn(window.screen, "width", "get").mockReturnValue(width);
  vi.spyOn(window.screen, "height", "get").mockReturnValue(height);
  return render(<Layout />);
};

describe("useIsMobile", () => {
  afterEach(async () => {
    vi.restoreAllMocks();
    await page.viewport(1280, 720);
  });

  it("is mobile for a touch phone held in landscape", async () => {
    const screen = await renderOnDevice(true, [844, 390]);

    await expect.element(screen.getByText("mobile")).toBeVisible();
  });

  it.each([
    ["a touch tablet", true, [1180, 820]],
    ["a small laptop screen", false, [1024, 576]],
  ] as const)("stays desktop on %s", async (_, isCoarse, size) => {
    const screen = await renderOnDevice(isCoarse, [...size]);

    await expect.element(screen.getByText("desktop")).toBeVisible();
  });
});
