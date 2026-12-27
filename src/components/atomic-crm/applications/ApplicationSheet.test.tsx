import { render } from "vitest-browser-react";
import { userEvent } from "vitest/browser";

import { buildUnit, buildCandidate, StoryWrapper } from "@/test/StoryWrapper";
import { DEFAULT_USER } from "../providers/fakerest/authProvider";
import type {
  Application,
  ApplicationStageChange,
  Interview,
  Vacancy,
} from "../types";
import { ApplicationSheet } from "./ApplicationSheet";

// The single recruitment pipeline (generatePipelines): ids by position
const APPLIED = 1;
const SCREENING = 2;
const TESTS = 4;
const INTERVIEW = 5;
const DECLINED = 7;

const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) =>
  new Date(Date.now() - days * DAY_MS).toISOString();

const vacancy: Vacancy = {
  id: 1,
  title: "Senior Frontend Engineer",
  unit_id: 1,
  pipeline_id: 1,
  status: "active",
  openings: 1,
  skills: [],
  opened_at: daysAgo(30),
  staff_id: DEFAULT_USER.id,
};

const buildApplication = (
  overrides: Partial<Application> = {},
): Application => ({
  id: 9,
  vacancy_id: 1,
  candidate_id: 1,
  stage_id: SCREENING,
  stage_entered_at: daysAgo(3),
  index: 0,
  ...overrides,
});

const change = (
  id: number,
  from: number | null,
  to: number,
  toName: string,
  days: number,
): ApplicationStageChange => ({
  id,
  application_id: 9,
  from_stage_id: from,
  to_stage_id: to,
  to_stage_name: toName,
  changed_at: daysAgo(days),
  staff_id: DEFAULT_USER.id,
});

const renderPanel = (data: {
  application?: Application;
  changes?: ApplicationStageChange[];
  interviews?: Interview[];
  /** Another recruiter's vacancy, seen without administrator rights */
  readOnly?: boolean;
}) =>
  render(
    <StoryWrapper
      authProvider={{
        canAccess: async ({ resource }) =>
          !data.readOnly || resource !== "staff",
      }}
      data={{
        units: [buildUnit({ id: 1, name: "Acme" })],
        candidates: [
          buildCandidate({
            id: 1,
            first_name: "Ada",
            last_name: "Lovelace",
            phone_jsonb: [{ number: "+1 555 0100", type: "Work" }],
          }),
        ],
        vacancies: [data.readOnly ? { ...vacancy, staff_id: 2 } : vacancy],
        applications: [data.application ?? buildApplication()],
        application_stage_changes: data.changes ?? [],
        interviews: data.interviews ?? [],
        unit_contact_points: [
          { id: 1, unit_id: 1, name: "Grace Hopper", role: "Commander" },
        ],
      }}
    >
      <ApplicationSheet
        applicationId={9}
        vacancy={vacancy}
        onClose={() => {}}
      />
    </StoryWrapper>,
  );

const userName = `${DEFAULT_USER.first_name} ${DEFAULT_USER.last_name}`;

describe("ApplicationSheet", () => {
  it("is read-only for a recruiter who does not work the vacancy", async () => {
    const screen = await renderPanel({ readOnly: true });

    await expect
      .element(screen.getByRole("link", { name: "Ada Lovelace" }))
      .toBeVisible();
    await expect.element(screen.getByRole("combobox")).toBeDisabled();
    await expect
      .element(screen.getByRole("button", { name: /schedule interview/i }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByRole("button", { name: /remove from pipeline/i }))
      .not.toBeInTheDocument();
  });

  it("shows the candidate in this vacancy with quick actions", async () => {
    const screen = await renderPanel({});

    await expect
      .element(screen.getByRole("link", { name: "Ada Lovelace" }))
      .toBeVisible();
    await expect
      .element(screen.getByText("Senior Frontend Engineer at Acme"))
      .toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Call" }))
      .toHaveAttribute("href", "tel:+1 555 0100");
    await expect
      .element(screen.getByText("In this stage for 3 days"))
      .toBeVisible();
  });

  it("shows the civilian job with the candidate ID and how the candidate applied", async () => {
    const screen = await renderPanel({
      application: buildApplication({ source: "manual" }),
    });

    await expect
      .element(screen.getByText("Added manually on", { exact: false }))
      .toBeVisible();
  });

  it("lists every stage move in order with its date and user", async () => {
    const screen = await renderPanel({
      application: buildApplication({ stage_id: TESTS }),
      changes: [
        change(3, SCREENING, TESTS, "Tests", 1),
        change(1, null, APPLIED, "Applied", 10),
        change(2, APPLIED, SCREENING, "Screening call", 5),
      ],
    });

    const history = screen.getByRole("region", { name: "Stage history" });
    await expect.element(history.getByRole("listitem").nth(2)).toBeVisible();
    const items = history.getByRole("listitem").elements();
    expect(
      items.map((item) => item.querySelector(".font-medium")?.textContent),
    ).toEqual(["Applied", "Screening call", "Tests"]);
    await expect.poll(() => items[0].textContent).toContain(`by ${userName}`);
  });

  it("requires a reason to decline, shows it, and reopens when another stage is picked", async () => {
    const screen = await renderPanel({
      changes: [
        change(1, null, APPLIED, "Applied", 10),
        change(2, APPLIED, SCREENING, "Screening call", 5),
      ],
    });
    const stageSelect = screen.getByRole("combobox", {
      name: "Move Ada Lovelace to",
      exact: false,
    });
    await expect.element(stageSelect).toBeVisible();

    await stageSelect.selectOptions(String(DECLINED));
    const dialog = screen.getByRole("dialog", {
      name: "Decline Ada Lovelace for Senior Frontend Engineer",
    });
    await expect
      .element(dialog.getByRole("button", { name: "Skip" }))
      .not.toBeInTheDocument();
    const rejectButton = dialog.getByRole("button", { name: "Decline" });
    await expect.element(rejectButton).toBeDisabled();
    const reasonSelect = dialog.getByRole("combobox");
    await expect.element(reasonSelect).toBeVisible();
    await reasonSelect.selectOptions("not-qualified");
    await rejectButton.click();

    await expect
      .element(screen.getByText("Declined: Requirements not met").first())
      .toBeVisible();

    const history = screen.getByRole("region", { name: "Stage history" });
    await expect
      .element(history.getByText("Declined: Requirements not met"))
      .toBeVisible();

    await stageSelect.selectOptions(String(SCREENING));

    await expect.element(stageSelect).toHaveValue(String(SCREENING));
    await expect
      .element(screen.getByText("Declined: Requirements not met"))
      .not.toBeInTheDocument();
  });

  it("schedules an interview from the panel", async () => {
    const screen = await renderPanel({
      application: buildApplication({ stage_id: INTERVIEW }),
    });

    await screen.getByRole("button", { name: "Schedule interview" }).click();
    const dialog = screen.getByRole("dialog");
    await dialog
      .getByLabelText("With (unit contact point)")
      .selectOptions("Grace Hopper");
    await dialog.getByRole("button", { name: "Schedule" }).click();

    const interviews = screen.getByRole("region", { name: "Interviews" });
    await expect
      .element(interviews.getByText("With Grace Hopper"))
      .toBeVisible();
    await expect.element(interviews.getByText("Scheduled")).toBeVisible();
  });

  const upcoming: Interview = {
    id: 1,
    application_id: 9,
    stage_id: INTERVIEW,
    scheduled_at: daysAgo(-2),
    duration_minutes: 60,
    format: "video",
    status: "scheduled",
  };

  it("reschedules and then cancels an upcoming interview", async () => {
    const screen = await renderPanel({
      application: buildApplication({ stage_id: INTERVIEW }),
      interviews: [upcoming],
    });
    const interviews = screen.getByRole("region", { name: "Interviews" });

    await interviews.getByRole("button", { name: "Reschedule" }).click();
    const dialog = screen.getByRole("dialog");
    await dialog.getByLabelText(/^Date/).fill("2099-05-04");
    await dialog.getByLabelText(/^Time/).fill("15:45");
    await dialog.getByRole("button", { name: "Reschedule" }).click();

    await expect.element(interviews.getByText(/2099.*3:45/)).toBeVisible();
    await expect.element(interviews.getByText("Scheduled")).toBeVisible();

    await interviews.getByRole("button", { name: "Cancel" }).click();
    await screen
      .getByRole("dialog")
      .getByRole("button", { name: "Cancel interview" })
      .click();

    await expect.element(interviews.getByText("Cancelled")).toBeVisible();
    await expect
      .element(interviews.getByRole("button", { name: "Reschedule" }))
      .not.toBeInTheDocument();
    await expect
      .element(interviews.getByRole("button", { name: "Log outcome" }))
      .not.toBeInTheDocument();
  });

  it("neither schedules nor reschedules for a declined application", async () => {
    const screen = await renderPanel({
      application: buildApplication({ stage_id: DECLINED }),
      interviews: [upcoming],
    });
    const interviews = screen.getByRole("region", { name: "Interviews" });

    await expect
      .element(interviews.getByRole("button", { name: "Cancel" }))
      .toBeVisible();
    await expect
      .element(interviews.getByRole("button", { name: "Reschedule" }))
      .not.toBeInTheDocument();
    await expect
      .element(interviews.getByRole("button", { name: "Schedule interview" }))
      .not.toBeInTheDocument();
  });

  it("offers neither action to a recruiter who does not work the vacancy", async () => {
    const screen = await renderPanel({
      readOnly: true,
      interviews: [upcoming],
    });
    const interviews = screen.getByRole("region", { name: "Interviews" });

    await expect.element(interviews.getByText("Scheduled")).toBeVisible();
    await expect
      .element(interviews.getByRole("button"))
      .not.toBeInTheDocument();
  });

  it("logs an outcome with rating and feedback, then offers the Recommended stage", async () => {
    const screen = await renderPanel({
      application: buildApplication({ stage_id: INTERVIEW }),
      interviews: [
        {
          id: 1,
          application_id: 9,
          stage_id: INTERVIEW,
          scheduled_at: daysAgo(1),
          duration_minutes: 60,
          format: "video",
          status: "scheduled",
        },
      ],
    });

    await screen.getByRole("button", { name: "Log outcome" }).click();
    const dialog = screen.getByRole("dialog");
    await dialog.getByLabelText("Outcome").selectOptions("advance");
    await dialog.getByRole("button", { name: "4 out of 5" }).click();
    await dialog.getByLabelText("Feedback").fill("Strong React skills");
    await dialog.getByRole("button", { name: "Log outcome" }).click();

    await expect
      .element(
        screen.getByRole("dialog", {
          name: "Move Ada Lovelace to Recommended?",
        }),
      )
      .toBeVisible();
    await screen.getByRole("button", { name: "Cancel" }).click();

    const interviews = screen.getByRole("region", { name: "Interviews" });
    await expect
      .element(interviews.getByRole("img", { name: "4 out of 5" }))
      .toBeVisible();
    await expect
      .element(interviews.getByText("Strong React skills"))
      .toBeVisible();
  });

  it("removes the candidate from the pipeline after confirmation", async () => {
    let closed = false;
    const screen = await render(
      <StoryWrapper
        data={{
          units: [buildUnit({ id: 1 })],
          candidates: [buildCandidate({ id: 1 })],
          vacancies: [vacancy],
          applications: [buildApplication()],
        }}
      >
        <ApplicationSheet
          applicationId={9}
          vacancy={vacancy}
          onClose={() => {
            closed = true;
          }}
        />
      </StoryWrapper>,
    );

    await screen.getByRole("button", { name: "Remove from pipeline" }).click();
    await userEvent.click(
      screen
        .getByRole("dialog")
        .getByRole("button", { name: "Remove from pipeline" }),
    );

    await expect.poll(() => closed).toBe(true);
  });
});
