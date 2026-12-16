import { render } from "vitest-browser-react";

import { buildCompany, buildContact, StoryWrapper } from "@/test/StoryWrapper";
import { DEFAULT_USER } from "../providers/fakerest/authProvider";
import type { Application, Job, Offer } from "../types";
import { ApplicationSheet } from "./ApplicationSheet";

// Seeded "Agency – tech" pipeline (generatePipelines): ids by position
const SCREENING = 2;
const OFFER = 6;
const PLACED = 7;

const job: Job = {
  id: 1,
  title: "Senior Frontend Engineer",
  company_id: 1,
  job_type_id: 1,
  pipeline_id: 1,
  status: "active",
  workplace: "remote",
  employment_type: "permanent",
  openings: 1,
  skills: [],
  opened_at: new Date().toISOString(),
  sales_id: DEFAULT_USER.id,
};

const application = (
  id: number,
  contactId: number,
  stageId: number,
): Application => ({
  id,
  job_id: 1,
  contact_id: contactId,
  stage_id: stageId,
  stage_entered_at: new Date().toISOString(),
  index: 0,
});

const renderPanel = (offers: Offer[] = []) =>
  render(
    <StoryWrapper
      data={{
        companies: [
          buildCompany({
            id: 1,
            name: "Acme",
            fee_percent: 18,
            guarantee_days: 60,
          }),
        ],
        contacts: [
          buildContact({
            id: 1,
            first_name: "Ada",
            last_name: "Lovelace",
            expected_salary: 90000,
          }),
          buildContact({ id: 2, first_name: "Alan", last_name: "Turing" }),
        ],
        jobs: [job],
        applications: [application(9, 1, OFFER), application(10, 2, SCREENING)],
        offers,
        placements: [],
      }}
    >
      <ApplicationSheet applicationId={9} job={job} onClose={() => {}} />
    </StoryWrapper>,
  );

describe("offers and placement in the application panel", () => {
  it("records a new offer prefilled from the expected salary and shows it", async () => {
    const screen = await renderPanel();

    await screen.getByRole("button", { name: "New offer" }).click();
    const dialog = screen.getByRole("dialog");
    await expect.element(dialog.getByLabelText("Salary")).toHaveValue(90000);
    await dialog.getByLabelText("Salary").fill("95000");
    await dialog.getByRole("button", { name: "Save" }).click();

    const offers = screen.getByRole("region", { name: "Offers" });
    await expect.element(offers.getByText("95,000")).toBeVisible();
  });

  it("places the candidate with the client's fee and guarantee, then closes the filled job", async () => {
    const screen = await renderPanel([
      {
        id: 1,
        application_id: 9,
        salary: 100000,
        start_date: "2027-01-01",
        status: "extended",
        created_at: new Date().toISOString(),
      },
    ]);
    const offers = screen.getByRole("region", { name: "Offers" });
    await expect.element(offers.getByText("100,000")).toBeVisible();

    await offers.getByLabelText("Status").selectOptions("accepted");
    await screen.getByRole("button", { name: "Place" }).click();

    const placement = screen.getByRole("dialog", {
      name: "Place Ada Lovelace",
    });
    await expect.element(placement.getByLabelText("Fee %")).toHaveValue(18);
    await expect
      .element(placement.getByLabelText("Fee amount"))
      .toHaveValue(18000);
    await expect
      .element(placement.getByTestId("guarantee-end"))
      .toHaveTextContent("2027-03-02");
    await placement.getByLabelText("Fee %").fill("20");
    await expect
      .element(placement.getByLabelText("Fee amount"))
      .toHaveValue(20000);
    await placement.getByRole("button", { name: "Place" }).click();

    await screen
      .getByRole("dialog", { name: "Job filled" })
      .getByRole("button", { name: "Mark filled and reject others" })
      .click();

    const section = screen.getByRole("region", { name: "Placement" });
    await expect.element(section.getByText("20,000")).toBeVisible();
    await expect.element(section.getByText("2027-03-02")).toBeVisible();
    await expect
      .element(section.getByLabelText("Invoice"))
      .toHaveValue("not_invoiced");
  });

  it("leaves the card in its stage when the placement dialog is cancelled", async () => {
    const screen = await renderPanel();
    const stageSelect = screen.getByRole("combobox", {
      name: "Move Ada Lovelace to",
      exact: false,
    });

    await stageSelect.selectOptions(String(PLACED));
    await screen
      .getByRole("dialog", { name: "Place Ada Lovelace" })
      .getByRole("button", { name: "Cancel" })
      .click();

    await expect.element(stageSelect).toHaveValue(String(OFFER));
  });
});
