import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { FirstStep, VacancyOpened } from "./DashboardStepper.stories";

const mockIsMobile = vi.hoisted(() => vi.fn(() => false));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: mockIsMobile }));

describe("DashboardStepper", () => {
  beforeEach(() => {
    mockIsMobile.mockReturnValue(false);
  });

  it("opens the data import dialog from the onboarding header", async () => {
    const screen = await render(<FirstStep />);

    await expect
      .element(screen.getByRole("heading", { name: "What's next?" }))
      .toBeVisible();

    await screen.getByRole("button", { name: "Import data" }).click();

    await expect.element(screen.getByLabelText("Resource")).toBeVisible();
  });

  it("starts with adding a unit and disables the next steps", async () => {
    const screen = await render(<FirstStep />);

    await expect.element(screen.getByText("0/3 done")).toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Add a unit" }))
      .toHaveAttribute("href", "/units/create");
    const openVacancy = screen.getByRole("link", { name: "Open a vacancy" });
    // A link has no native disabled state: it is announced and styled by hand
    await expect.element(openVacancy).toHaveAttribute("aria-disabled", "true");
    const style = getComputedStyle(openVacancy.element());
    expect(style.pointerEvents).toBe("none");
    expect(Number(style.opacity)).toBeLessThan(1);
  });

  it("sends to the vacancy page to add candidates once a vacancy is open", async () => {
    const screen = await render(<VacancyOpened />);

    await expect.element(screen.getByText("2/3 done")).toBeVisible();
    const addCandidates = screen.getByRole("link", {
      name: "Go to the vacancy",
    });
    await expect
      .element(addCandidates)
      .toHaveAttribute("href", "/vacancies/3/show");
    await expect.element(addCandidates).not.toHaveAttribute("aria-disabled");
  });
});
