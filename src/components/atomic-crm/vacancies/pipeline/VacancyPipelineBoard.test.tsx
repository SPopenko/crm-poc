import { render } from "vitest-browser-react";
import { page, userEvent } from "vitest/browser";

import {
  buildCandidate,
  buildUnit,
  createCrmDb,
  StoryWrapper,
} from "@/test/StoryWrapper";
import { createDataProvider } from "../../providers/fakerest";
import { DEFAULT_USER } from "../../providers/fakerest/authProvider";
import type { Db } from "../../providers/fakerest/dataGenerator/types";
import { Desktop, Empty } from "./VacancyPipelineBoard.stories";

const INTERVIEW = 5;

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

describe("VacancyPipelineBoard", () => {
  beforeAll(() => {
    page.viewport(1600, 900);
  });

  it("shows one column per stage in pipeline order with the declined stage collapsed last", async () => {
    const screen = await render(<Desktop />);

    await expect.element(column(screen, "Applied")).toBeVisible();
    const names = Array.from(
      document.querySelectorAll("section[data-stage-id] h3"),
    ).map((heading) => heading.textContent);
    expect(names).toEqual([
      "Applied",
      "Screening call",
      "Documents check",
      "Tests",
      "Interview",
      "Recommended",
    ]);
    await expect
      .element(screen.getByRole("button", { name: "Show Declined (1)" }))
      .toBeVisible();
  });

  it("expands the declined column with its reasons and collapses it again", async () => {
    const screen = await render(<Desktop />);

    await screen.getByRole("button", { name: "Show Declined (1)" }).click();

    await expect
      .element(screen.getByText("Salary expectations too high"))
      .toBeVisible();
    await screen.getByRole("button", { name: "Collapse" }).click();
    await expect
      .element(screen.getByText("Salary expectations too high"))
      .not.toBeInTheDocument();
  });

  it("shows time in stage and the submitted icon", async () => {
    const screen = await render(<Desktop />);

    await expect
      .element(
        screen.getByRole("listitem", { name: "Grace Hopper" }).getByText("10d"),
      )
      .toBeVisible();
    await expect
      .element(
        screen
          .getByRole("listitem", { name: "Linus Torvalds" })
          .getByLabelText("Submitted to the unit"),
      )
      .toBeInTheDocument();
    await expect.element(screen.getByText(/SLA/)).not.toBeInTheDocument();
  });

  it("moves a card to the next active stage right away", async () => {
    const screen = await render(<Desktop />);
    await expect
      .element(column(screen, "Applied").getByText("Ada Lovelace"))
      .toBeVisible();

    await dragWithKeyboard(screen, "Ada Lovelace", "{ArrowRight}");

    await expect
      .element(column(screen, "Screening call").getByText("Ada Lovelace"))
      .toBeVisible();
    await expect
      .element(column(screen, "Applied").getByText("Ada Lovelace"))
      .not.toBeInTheDocument();
    await expect
      .element(
        screen.getByRole("listitem", { name: "Ada Lovelace" }).getByText("0d"),
      )
      .toBeVisible();
  });

  it("asks for a reason when a card is dropped on Declined and restores it on cancel", async () => {
    const screen = await render(<Desktop />);
    await screen.getByRole("button", { name: "Show Declined (1)" }).click();
    await expect
      .element(column(screen, "Applied").getByText("Alan Turing"))
      .toBeVisible();

    await dragWithKeyboard(screen, "Alan Turing", "{ArrowRight}", 6);

    await expect.element(screen.getByRole("dialog")).toBeVisible();
    await screen.getByRole("button", { name: "Cancel" }).click();

    await expect
      .element(column(screen, "Applied").getByText("Alan Turing"))
      .toBeVisible();
    await expect
      .element(column(screen, "Declined").getByText("Alan Turing"))
      .not.toBeInTheDocument();
  });

  it("keeps a reordered card in its new position", async () => {
    const screen = await render(<Desktop />);
    await expect
      .element(column(screen, "Applied").getByText("Ada Lovelace"))
      .toBeVisible();

    await dragWithKeyboard(screen, "Ada Lovelace", "{ArrowDown}");

    await expect
      .poll(() =>
        Array.from(
          document.querySelectorAll(
            'section[aria-label="Applied"] [role="listitem"]',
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

  it("tells the recruiter the board is empty", async () => {
    const screen = await render(<Empty />);

    await expect.element(screen.getByText(/No candidates yet/)).toBeVisible();
  });
});

describe("VacancyPipelineBoard with a slow move", () => {
  beforeAll(() => {
    page.viewport(1600, 900);
  });

  it("moves a second card while the first move is still running", async () => {
    const moveApplication = vi.fn(() => new Promise<never>(() => {}));
    const screen = await render(
      <StoryWrapper
        data={
          {
            units: [buildUnit({ id: 1 })],
            candidates: ["Ada", "Alan"].map((first_name, index) =>
              buildCandidate({ id: index + 1, first_name }),
            ),
            vacancies: [
              {
                id: 1,
                title: "Systems technician",
                unit_id: 1,
                pipeline_id: 1,
                status: "active",
                openings: 1,
                skills: [],
                opened_at: "2026-11-01",
                staff_id: DEFAULT_USER.id,
              },
            ],
            applications: [1, 2].map((id) => ({
              id,
              vacancy_id: 1,
              candidate_id: id,
              stage_id: 1,
              stage_entered_at: new Date().toISOString(),
              index: id - 1,
            })),
          } as Partial<Db>
        }
        dataProvider={{ moveApplication }}
        initialEntries={["/vacancies/1/show"]}
      >
        <></>
      </StoryWrapper>,
    );
    await expect
      .element(column(screen, "Applied").getByText("Ada Lovelace"))
      .toBeVisible();

    await dragWithKeyboard(screen, "Ada Lovelace", "{ArrowRight}");
    await expect
      .poll(() => moveApplication.mock.calls.length, { timeout: 10_000 })
      .toBe(1);
    await dragWithKeyboard(screen, "Alan Lovelace", "{ArrowRight}");

    await expect
      .poll(() => moveApplication.mock.calls.length, { timeout: 10_000 })
      .toBe(2);
  });
});

describe("VacancyPipelineBoard recommending a candidate", () => {
  beforeAll(() => {
    page.viewport(1600, 900);
  });

  /** One opening, two candidates in Interview */
  const renderInterviewBoard = async () => {
    const data = {
      units: [buildUnit({ id: 1 })],
      candidates: ["Ada", "Alan"].map((first_name, index) =>
        buildCandidate({
          id: index + 1,
          first_name,
          last_name: "Candidate",
          document_type: "passport",
          document_number: "FE 482913",
        }),
      ),
      vacancies: [
        {
          id: 1,
          title: "Systems technician",
          unit_id: 1,
          pipeline_id: 1,
          status: "active",
          openings: 1,
          skills: [],
          opened_at: "2026-11-01",
          staff_id: DEFAULT_USER.id,
        },
      ],
      applications: [1, 2].map((id) => ({
        id,
        vacancy_id: 1,
        candidate_id: id,
        stage_id: INTERVIEW,
        stage_entered_at: new Date().toISOString(),
        index: id - 1,
      })),
    } as Partial<Db>;
    const provider = createDataProvider({
      db: createCrmDb(data),
      silent: true,
    });
    const reorderApplications = vi.fn(provider.reorderApplications);
    const screen = await render(
      <StoryWrapper
        dataProvider={{ ...provider, reorderApplications }}
        initialEntries={["/vacancies/1/show"]}
      >
        <></>
      </StoryWrapper>,
    );
    await expect
      .element(column(screen, "Interview").getByText("Ada Candidate"))
      .toBeVisible();
    await dragWithKeyboard(screen, "Ada Candidate", "{ArrowRight}");
    await expect
      .element(screen.getByRole("dialog", { name: "Recommend Ada Candidate" }))
      .toBeVisible();
    return { screen, reorderApplications };
  };

  const confirm = (screen: Awaited<ReturnType<typeof render>>) =>
    screen.getByRole("button", { name: "Confirm recommendation" }).click();

  it("saves no card positions once the drag closed the vacancy", async () => {
    const { screen, reorderApplications } = await renderInterviewBoard();
    await expect
      .element(screen.getByRole("checkbox", { name: /Mark vacancy as filled/ }))
      .toBeChecked();

    await confirm(screen);

    await expect
      .element(screen.getByText(/Ada Candidate recommended/))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Duplicate as new" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: "Show Declined (1)" }))
      .toBeVisible();
    expect(reorderApplications).not.toHaveBeenCalled();
  });

  it("still saves the card positions when the vacancy stays open", async () => {
    const { screen, reorderApplications } = await renderInterviewBoard();
    const markFilled = screen.getByRole("checkbox", {
      name: /Mark vacancy as filled/,
    });
    // ticked by default only once the records have loaded: an earlier click
    // would tick it instead of clearing it
    await expect.element(markFilled).toBeChecked();
    await markFilled.click();
    await expect.element(markFilled).not.toBeChecked();

    await confirm(screen);

    await expect
      .poll(() => reorderApplications.mock.calls, { timeout: 5_000 })
      .toEqual([[[{ id: 2, index: 0 }]]]);
  });
});

describe("VacancyPipelineBoard on mobile", () => {
  beforeAll(async () => {
    await page.viewport(390, 844);
  });

  it("moves a card with the stage select instead of drag and drop", async () => {
    const screen = await render(<Desktop />);

    await screen
      .getByRole("combobox", { name: /Ada Lovelace/ })
      .selectOptions("Screening call");

    await expect
      .element(column(screen, "Screening call").getByText("Ada Lovelace"))
      .toBeVisible();
  });
});
