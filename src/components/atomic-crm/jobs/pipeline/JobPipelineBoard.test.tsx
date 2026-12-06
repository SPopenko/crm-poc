import { render } from "vitest-browser-react";
import { page, userEvent } from "vitest/browser";

import { Desktop, Empty } from "./JobPipelineBoard.stories";

const column = (screen: Awaited<ReturnType<typeof render>>, name: string) =>
  screen.getByRole("region", { name, exact: true });

/** Keyboard drag and drop (@hello-pangea/dnd): lift, move, drop */
const dragWithKeyboard = async (
  screen: Awaited<ReturnType<typeof render>>,
  cardName: string,
  key: "{ArrowRight}" | "{ArrowDown}",
  times = 1,
) => {
  const card = screen.getByRole("listitem", { name: cardName });
  await card.element().focus();
  await userEvent.keyboard(" ");
  for (let i = 0; i < times; i++) {
    await userEvent.keyboard(key);
  }
  await userEvent.keyboard(" ");
};

describe("JobPipelineBoard", () => {
  beforeAll(() => {
    page.viewport(1600, 900);
  });

  it("shows one column per stage in pipeline order with the rejected stage collapsed last", async () => {
    const screen = await render(<Desktop />);

    await expect.element(column(screen, "Sourced")).toBeVisible();
    const names = Array.from(
      document.querySelectorAll("section[data-stage-id] h3"),
    ).map((heading) => heading.textContent);
    expect(names).toEqual([
      "Sourced",
      "Screening",
      "Tech test",
      "Submitted to client",
      "Client interview",
      "Offer",
      "Placed",
    ]);
    await expect
      .element(screen.getByRole("button", { name: "Show Rejected (1)" }))
      .toBeVisible();
  });

  it("expands the rejected column with its reasons and collapses it again", async () => {
    const screen = await render(<Desktop />);

    await screen.getByRole("button", { name: "Show Rejected (1)" }).click();

    await expect
      .element(screen.getByText("Salary expectations too high"))
      .toBeVisible();
    await screen.getByRole("button", { name: "Collapse" }).click();
    await expect
      .element(screen.getByText("Salary expectations too high"))
      .not.toBeInTheDocument();
  });

  it("shows time in stage, amber over SLA, the offer salary and the submitted icon", async () => {
    const screen = await render(<Desktop />);

    const overdue = screen
      .getByRole("listitem", { name: "Grace Hopper" })
      .getByText("10d");
    await expect.element(overdue).toHaveAttribute("data-over-sla", "true");
    await expect
      .element(
        screen.getByRole("listitem", { name: "Ada Lovelace" }).getByText("1d"),
      )
      .toHaveAttribute("data-over-sla", "false");
    await expect
      .element(
        screen
          .getByRole("listitem", { name: "Margaret Hamilton" })
          .getByText("125K"),
      )
      .toBeVisible();
    await expect
      .element(
        screen
          .getByRole("listitem", { name: "Linus Torvalds" })
          .getByLabelText("Submitted to the client"),
      )
      .toBeInTheDocument();
    await expect.element(screen.getByText("SLA 7d")).toBeVisible();
  });

  it("moves a card to the next active stage right away", async () => {
    const screen = await render(<Desktop />);
    await expect
      .element(column(screen, "Sourced").getByText("Ada Lovelace"))
      .toBeVisible();

    await dragWithKeyboard(screen, "Ada Lovelace", "{ArrowRight}");

    await expect
      .element(column(screen, "Screening").getByText("Ada Lovelace"))
      .toBeVisible();
    await expect
      .element(column(screen, "Sourced").getByText("Ada Lovelace"))
      .not.toBeInTheDocument();
    await expect
      .element(
        screen.getByRole("listitem", { name: "Ada Lovelace" }).getByText("0d"),
      )
      .toBeVisible();
  });

  it("asks for a reason when a card is dropped on Rejected and restores it on cancel", async () => {
    const screen = await render(<Desktop />);
    await screen.getByRole("button", { name: "Show Rejected (1)" }).click();
    await expect
      .element(column(screen, "Sourced").getByText("Alan Turing"))
      .toBeVisible();

    await dragWithKeyboard(screen, "Alan Turing", "{ArrowRight}", 7);

    await expect.element(screen.getByRole("dialog")).toBeVisible();
    await screen.getByRole("button", { name: "Cancel" }).click();

    await expect
      .element(column(screen, "Sourced").getByText("Alan Turing"))
      .toBeVisible();
    await expect
      .element(column(screen, "Rejected").getByText("Alan Turing"))
      .not.toBeInTheDocument();
  });

  it("keeps a reordered card in its new position", async () => {
    const screen = await render(<Desktop />);
    await expect
      .element(column(screen, "Sourced").getByText("Ada Lovelace"))
      .toBeVisible();

    await dragWithKeyboard(screen, "Ada Lovelace", "{ArrowDown}");

    await expect
      .poll(() =>
        Array.from(
          document.querySelectorAll(
            'section[aria-label="Sourced"] [role="listitem"]',
          ),
        ).map((item) => item.getAttribute("aria-label")),
      )
      .toEqual(["Alan Turing", "Ada Lovelace"]);
  });

  it("filters cards by name or skill", async () => {
    const screen = await render(<Desktop />);
    await expect.element(screen.getByText("Ada Lovelace")).toBeVisible();

    await screen
      .getByRole("searchbox", { name: "Filter cards by name or skill…" })
      .fill("rust");

    await expect.element(screen.getByText("Alan Turing")).toBeVisible();
    await expect
      .element(screen.getByText("Ada Lovelace"))
      .not.toBeInTheDocument();
  });

  it("opens the application panel when a card is clicked", async () => {
    const screen = await render(<Desktop />);

    await screen.getByRole("listitem", { name: "Ada Lovelace" }).click();

    await expect
      .element(screen.getByRole("dialog").getByText("Ada Lovelace"))
      .toBeVisible();
  });

  it("invites to add candidates on an empty board", async () => {
    const screen = await render(<Empty />);

    await expect.element(screen.getByText(/No candidates yet/)).toBeVisible();
    // The job page header has its own "Add candidates": use the board's
    await screen
      .getByRole("tabpanel", { name: "Pipeline" })
      .getByRole("button", { name: "Add candidates" })
      .click();
    await screen.getByRole("checkbox", { name: "Ada Lovelace" }).click();
    await screen.getByRole("button", { name: "Add 1" }).click();

    await expect
      .element(column(screen, "Sourced").getByText("Ada Lovelace"))
      .toBeVisible();
  });
});

describe("JobPipelineBoard on mobile", () => {
  beforeAll(() => {
    page.viewport(390, 844);
  });

  it("moves a card with the stage select instead of drag and drop", async () => {
    const screen = await render(<Desktop />);

    await screen
      .getByRole("combobox", { name: /Ada Lovelace/ })
      .selectOptions("Screening");

    await expect
      .element(column(screen, "Screening").getByText("Ada Lovelace"))
      .toBeVisible();
  });
});
