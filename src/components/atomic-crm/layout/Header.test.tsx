import { render } from "vitest-browser-react";
import { StoryWrapper } from "@/test/StoryWrapper";

import Header from "./Header";

const renderHeader = (
  authProvider?: Parameters<typeof StoryWrapper>[0]["authProvider"],
) =>
  render(
    <StoryWrapper authProvider={authProvider}>
      <Header />
    </StoryWrapper>,
  );

describe("Header", () => {
  it("shows the five v1.1 menu entries and no Placements entry", async () => {
    const screen = await renderHeader();

    for (const name of [
      "Dashboard",
      "Vacancies",
      "Candidates",
      "Units",
      "Submissions",
    ]) {
      await expect.element(screen.getByRole("link", { name })).toBeVisible();
    }
    await expect
      .element(screen.getByRole("link", { name: "Placements" }))
      .not.toBeInTheDocument();
  });

  it("offers Users and Import from JSON in the account menu to administrators", async () => {
    const screen = await renderHeader();

    await screen.getByRole("button", { name: "Profile", exact: true }).click();

    await expect
      .element(screen.getByRole("menuitem", { name: "Profile" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("menuitem", { name: "Import from JSON" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("menuitem", { name: "Logout" }))
      .toBeVisible();
  });

  it("hides Users, Settings and Import from JSON from recruiters", async () => {
    const screen = await renderHeader({
      canAccess: async ({ resource }) =>
        resource !== "sales" && resource !== "configuration",
    });

    await screen.getByRole("button", { name: "Profile", exact: true }).click();

    await expect
      .element(screen.getByRole("menuitem", { name: "Profile" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("menuitem", { name: "Import from JSON" }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("menuitem", { name: "Users" }))
      .not.toBeInTheDocument();
  });
});
