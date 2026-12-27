import { render } from "vitest-browser-react";
import { commands } from "vitest/browser";

import { buildUnit, buildCandidate, StoryWrapper } from "@/test/StoryWrapper";
import { DEFAULT_USER } from "../providers/fakerest/authProvider";
import { generatePipelines } from "../providers/fakerest/dataGenerator/pipelines";
import type { Db } from "../providers/fakerest/dataGenerator/types";
import type { Application, Candidate, Vacancy } from "../types";
import { ApplicationSheet } from "./ApplicationSheet";

// Stage ids of the single pipeline (generatePipelines)
const INTERVIEW = 5;
const RECOMMENDED = 6;

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 86400000).toISOString();

const vacancy: Vacancy = {
  id: 1,
  title: "Systems technician",
  unit_id: 1,
  pipeline_id: 1,
  status: "active",
  openings: 1,
  skills: [],
  opened_at: daysAgo(30),
  staff_id: DEFAULT_USER.id,
};

const application: Application = {
  id: 9,
  vacancy_id: 1,
  candidate_id: 1,
  stage_id: INTERVIEW,
  stage_entered_at: daysAgo(2),
  index: 0,
};

const renderPanel = (
  candidate: Partial<Candidate>,
  letters: unknown[] = [],
  interviews: unknown[] = [],
) =>
  render(
    <StoryWrapper
      data={
        {
          ...generatePipelines({} as Db),
          units: [buildUnit({ id: 1, name: "Unit Alpha" })],
          candidates: [buildCandidate({ id: 1, ...candidate })],
          vacancies: [vacancy],
          applications: [application],
          application_stage_changes: [],
          interviews,
          recommendation_letters: letters,
        } as Partial<Db>
      }
    >
      <ApplicationSheet
        applicationId={9}
        vacancy={vacancy}
        onClose={() => {}}
      />
    </StoryWrapper>,
  );

describe("Recommending a candidate from the panel", () => {
  afterEach(() => commands.setTimezone(""));

  it("blocks the recommendation while the letter lacks required candidate data", async () => {
    const screen = await renderPanel({});

    await screen
      .getByRole("combobox", { name: "Move Ada Lovelace to", exact: false })
      .selectOptions(String(RECOMMENDED));

    const dialog = screen.getByRole("dialog", {
      name: "Recommend Ada Lovelace",
    });
    await expect
      .element(dialog.getByText("ID document missing", { exact: false }))
      .toBeVisible();
    await expect
      .element(dialog.getByRole("button", { name: "Skip" }))
      .not.toBeInTheDocument();
    await expect
      .element(dialog.getByRole("button", { name: "Confirm recommendation" }))
      .toBeDisabled();
  });

  it("issues the letter and shows it on the panel after confirming", async () => {
    const screen = await renderPanel({
      document_type: "passport",
      document_number: "FE 482913",
    });

    await screen
      .getByRole("combobox", { name: "Move Ada Lovelace to", exact: false })
      .selectOptions(String(RECOMMENDED));
    const dialog = screen.getByRole("dialog", {
      name: "Recommend Ada Lovelace",
    });
    await dialog
      .getByRole("button", { name: "Confirm recommendation" })
      .click();

    await expect
      .element(screen.getByRole("button", { name: /^Open letter/ }))
      .toBeVisible();
    await expect
      .element(screen.getByText("RL-", { exact: false }).first())
      .toBeVisible();
  });

  it("blocks the recommendation and says the decision date is required", async () => {
    const screen = await renderPanel({
      document_type: "passport",
      document_number: "FE 482913",
    });
    await screen
      .getByRole("combobox", { name: "Move Ada Lovelace to", exact: false })
      .selectOptions(String(RECOMMENDED));
    const dialog = screen.getByRole("dialog", {
      name: "Recommend Ada Lovelace",
    });
    const confirm = dialog.getByRole("button", {
      name: "Confirm recommendation",
    });
    await expect.element(confirm).toBeEnabled();

    await dialog.getByLabelText("Decision date").fill("");

    await expect
      .element(dialog.getByText("Required", { exact: true }))
      .toBeVisible();
    await expect.element(confirm).toBeDisabled();
  });

  it("says that an interview without a result is left out of the letter", async () => {
    const screen = await renderPanel(
      { document_type: "passport", document_number: "FE 482913" },
      [],
      [
        {
          id: 1,
          application_id: 9,
          scheduled_at: daysAgo(1),
          status: "scheduled",
        },
      ],
    );

    await screen
      .getByRole("combobox", { name: "Move Ada Lovelace to", exact: false })
      .selectOptions(String(RECOMMENDED));

    await expect
      .element(screen.getByText("has no result yet", { exact: false }))
      .toBeVisible();
  });

  it("does not issue a letter for a document type without a number", async () => {
    const screen = await renderPanel({
      date_of_birth: "1996-04-02",
      document_type: "passport",
      document_number: "  ",
    });

    await screen
      .getByRole("combobox", { name: "Move Ada Lovelace to", exact: false })
      .selectOptions(String(RECOMMENDED));
    const dialog = screen.getByRole("dialog", {
      name: "Recommend Ada Lovelace",
    });

    await expect
      .element(dialog.getByText("ID document missing", { exact: false }))
      .toBeVisible();
    await expect
      .element(dialog.getByRole("button", { name: "Confirm recommendation" }))
      .toBeDisabled();
  });

  it("previews a 1 January number in its own year, west of UTC", async () => {
    await commands.setTimezone("America/Los_Angeles");
    const screen = await renderPanel({});

    await screen
      .getByRole("combobox", { name: "Move Ada Lovelace to", exact: false })
      .selectOptions(String(RECOMMENDED));
    const dialog = screen.getByRole("dialog", {
      name: "Recommend Ada Lovelace",
    });
    await dialog.getByLabelText("Decision date").fill("2031-01-01");

    await expect
      .element(dialog.getByLabelText("Letter number"))
      .toHaveValue("RL-2031-0001");
  });

  it("opens every letter issued for the application", async () => {
    const letter = {
      application_id: 9,
      candidate_id: 1,
      vacancy_id: 1,
      decision_date: "2026-12-01",
    };
    const screen = await renderPanel({}, [
      {
        ...letter,
        id: 1,
        letter_number: "RL-1",
        body: "First decision",
        issued_at: daysAgo(9),
      },
      {
        ...letter,
        id: 2,
        letter_number: "RL-2",
        body: "Second decision",
        issued_at: daysAgo(1),
      },
    ]);
    await expect
      .element(screen.getByRole("button", { name: "Open letter RL-2" }))
      .toBeVisible();

    await screen.getByRole("button", { name: "Open letter RL-1" }).click();

    await expect.element(screen.getByText("First decision")).toBeVisible();
  });
});
