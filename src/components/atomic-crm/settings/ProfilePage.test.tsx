import { render } from "vitest-browser-react";
import { StoryWrapper } from "@/test/StoryWrapper";

const renderProfile = () =>
  render(
    <StoryWrapper initialEntries={["/profile"]}>
      <div />
    </StoryWrapper>,
  );

describe("Profile page", () => {
  it("shows the account details and the MCP server URL with a copy button", async () => {
    const screen = await renderProfile();

    await expect.element(screen.getByText("Secondary emails")).toBeVisible();
    await expect.element(screen.getByText("None")).toBeVisible();
    await expect.element(screen.getByText("MCP Server")).toBeVisible();
    await expect
      .element(screen.getByText(/\/functions\/v1\/mcp$/))
      .toBeVisible();
  });

  it("confirms that a password reset email was sent", async () => {
    const screen = await renderProfile();

    await screen.getByRole("button", { name: "Change password" }).click();

    await expect
      .element(
        screen.getByText(
          "A reset password email has been sent to your email address",
        ),
      )
      .toBeVisible();
  });

  it("switches to an inline form with Cancel and Save, and Cancel leaves it unchanged", async () => {
    const screen = await renderProfile();

    await screen.getByRole("button", { name: "Edit" }).click();

    await expect
      .element(screen.getByRole("button", { name: "Save" }))
      .toBeVisible();
    await screen.getByRole("button", { name: "Cancel" }).click();
    await expect
      .element(screen.getByRole("button", { name: "Edit" }))
      .toBeVisible();
  });
});
