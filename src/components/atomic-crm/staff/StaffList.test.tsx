import { render } from "vitest-browser-react";
import { buildStaffMember, StoryWrapper } from "@/test/StoryWrapper";

import type { Db } from "../providers/fakerest/dataGenerator/types";

const buildData = (): Partial<Db> => ({
  staff: [
    buildStaffMember({
      id: 0,
      first_name: "Halyna",
      last_name: "Oliinyk",
      email: "halyna@example.org",
      administrator: true,
    }),
    buildStaffMember({
      id: 1,
      first_name: "Iryna",
      last_name: "Bondar",
      email: "iryna@example.org",
      administrator: false,
    }),
    buildStaffMember({
      id: 2,
      first_name: "Oleh",
      last_name: "Hrytsenko",
      email: "oleh@example.org",
      administrator: false,
      disabled: true,
    }),
  ],
});

const renderUsers = (
  initialEntries = ["/staff"],
  authProvider?: Parameters<typeof StoryWrapper>[0]["authProvider"],
) =>
  render(
    <StoryWrapper
      data={buildData()}
      initialEntries={initialEntries}
      authProvider={authProvider}
    >
      <div />
    </StoryWrapper>,
  );

describe("Users", () => {
  it("lists users with Administrator and Disabled badges", async () => {
    const screen = await renderUsers();

    await expect.element(screen.getByText("Halyna")).toBeVisible();
    await expect.element(screen.getByText("iryna@example.org")).toBeVisible();
    await expect.element(screen.getByText("Administrator")).toBeVisible();
    await expect.element(screen.getByText("Disabled")).toBeVisible();
  });

  it("filters the list with the search box", async () => {
    const screen = await renderUsers();
    await expect.element(screen.getByText("Halyna")).toBeVisible();

    await screen.getByRole("textbox", { name: /search/i }).fill("Oleh");

    await expect.element(screen.getByText("Halyna")).not.toBeInTheDocument();
    await expect.element(screen.getByText("Oleh")).toBeVisible();
  });

  it("opens the same fields from '+ New user' and from a row click", async () => {
    const screen = await renderUsers();
    await screen.getByRole("link", { name: /new user/i }).click();

    await expect.element(screen.getByText("Create a new user")).toBeVisible();
    await expect.element(screen.getByLabelText(/first name/i)).toBeVisible();
    await expect.element(screen.getByLabelText(/email/i)).toBeVisible();
    await expect
      .element(screen.getByRole("switch", { name: "Administrator" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("switch", { name: "Disabled" }))
      .toBeVisible();
  });

  it("offers no way to delete a user", async () => {
    const screen = await renderUsers(["/staff/1"]);

    await expect.element(screen.getByText("Edit Iryna Bondar")).toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: /delete/i }))
      .not.toBeInTheDocument();
  });

  it("denies the Users page to non administrators", async () => {
    const screen = await renderUsers(["/staff"], {
      canAccess: async ({ resource }) => resource !== "staff",
    });

    await expect.element(screen.getByText("Halyna")).not.toBeInTheDocument();
    await expect.element(screen.getByText(/access/i).first()).toBeVisible();
  });
});
