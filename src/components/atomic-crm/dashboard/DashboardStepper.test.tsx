import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { FirstStep, JobOpened } from "./DashboardStepper.stories";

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

  it("starts with adding a client and disables the next steps", async () => {
    const screen = await render(<FirstStep />);

    await expect.element(screen.getByText("0/3 done")).toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Add a client" }))
      .toHaveAttribute("href", "/companies/create");
    const openJob = screen.getByRole("link", { name: "Open a job" });
    // A link has no native disabled state: it is announced and styled by hand
    await expect.element(openJob).toHaveAttribute("aria-disabled", "true");
    const style = getComputedStyle(openJob.element());
    expect(style.pointerEvents).toBe("none");
    expect(Number(style.opacity)).toBeLessThan(1);
  });

  it("sends to the job page to add candidates once a job is open", async () => {
    const screen = await render(<JobOpened />);

    await expect.element(screen.getByText("2/3 done")).toBeVisible();
    const addCandidates = screen.getByRole("link", { name: "Add candidates" });
    await expect.element(addCandidates).toHaveAttribute("href", "/jobs/3/show");
    await expect.element(addCandidates).not.toHaveAttribute("aria-disabled");
  });
});
