import { render } from "vitest-browser-react";
import { buildUnit, StoryWrapper } from "@/test/StoryWrapper";

import type { Db } from "../providers/fakerest/dataGenerator/types";

const vacancy = (overrides: Record<string, unknown>) => ({
  id: 1,
  title: "Logistics coordinator",
  unit_id: 1,
  pipeline_id: 1,
  status: "active",
  openings: 1,
  skills: [],
  opened_at: "2026-12-01",
  is_public: true,
  staff_id: null,
  ...overrides,
});

const data = (): Partial<Db> =>
  ({
    units: [buildUnit({ id: 1, name: "Unit North" })],
    vacancies: [
      vacancy({}),
      vacancy({ id: 2, title: "Closed one", status: "filled" }),
      vacancy({ id: 3, title: "Internal one", is_public: false }),
    ],
  }) as unknown as Partial<Db>;

const open = (query: string) =>
  render(
    <StoryWrapper data={data()} initialEntries={[`/apply?${query}`]}>
      <div />
    </StoryWrapper>,
  );

describe("public application form", () => {
  it("shows the vacancy and its unit from the link", async () => {
    const screen = await open("vacancy=1&lang=en");

    await expect
      .element(screen.getByText("Logistics coordinator"))
      .toBeVisible();
    await expect.element(screen.getByText(/Unit North/)).toBeVisible();
  });

  it("does not open a vacancy that is not public", async () => {
    const screen = await open("vacancy=3&lang=en");

    await expect
      .element(screen.getByText(/not open for applications/))
      .toBeVisible();
    await expect
      .element(screen.getByText("Internal one"))
      .not.toBeInTheDocument();
  });

  it("switches the labels to Spanish without losing the form", async () => {
    const screen = await open("vacancy=1&lang=en");
    await screen.getByRole("textbox", { name: /Full name/ }).fill("Ana López");

    await screen.getByRole("button", { name: "ES" }).click();

    await expect
      .element(screen.getByRole("button", { name: "Enviar solicitud" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("textbox", { name: /Nombre completo/ }))
      .toHaveValue("Ana López");
  });

  it("requires consent and the mandatory fields before sending", async () => {
    const screen = await open("vacancy=1&lang=en");

    await screen.getByRole("button", { name: "Submit application" }).click();

    await expect
      .element(screen.getByText("Consent is required to apply"))
      .toBeVisible();
    await expect
      .element(screen.getByText("Application received"))
      .not.toBeInTheDocument();
  });

  it("creates the candidate and shows an application reference", async () => {
    const screen = await open("vacancy=1&lang=en&site=unit.example");
    await screen.getByRole("textbox", { name: /Full name/ }).fill("Ana López");
    await screen.getByLabelText(/Date of birth/).fill("1994-03-12");
    await screen.getByLabelText(/Phone/).fill("+380 50 123 4567");
    await screen
      .getByRole("textbox", { name: /passport or ID card number/ })
      .fill("FX 482913");
    await screen.getByRole("checkbox").click();

    await screen.getByRole("button", { name: "Submit application" }).click();

    await expect
      .element(screen.getByText("Application received"))
      .toBeVisible();
    await expect.element(screen.getByText(/^A-[0-9A-Z]{8}$/)).toBeVisible();
  });

  it("issues an FN ID to a foreign citizen and asks for the country", async () => {
    const screen = await open("vacancy=1&lang=en");
    await screen.getByRole("button", { name: "Other country" }).click();
    await screen.getByRole("textbox", { name: /Full name/ }).fill("José Peña");
    await screen.getByLabelText(/Date of birth/).fill("1990-05-02");
    await screen.getByLabelText(/Phone/).fill("+57 310 555 0142");
    await screen
      .getByRole("textbox", { name: /Passport number/ })
      .fill("AB123456");
    await screen.getByRole("checkbox").click();

    await screen.getByRole("button", { name: "Submit application" }).click();
    await expect.element(screen.getByText("Country *")).toBeVisible();
    await expect
      .element(screen.getByText("This field is required"))
      .toBeVisible();

    await screen.getByLabelText(/^Country/).selectOptions("CO");
    await screen.getByRole("button", { name: "Submit application" }).click();

    await expect.element(screen.getByText(/^A-[0-9A-Z]{8}$/)).toBeVisible();
  });

  it("tells the candidate when the vacancy is not open", async () => {
    const screen = await open("vacancy=2&lang=en");

    await expect
      .element(screen.getByText(/not open for applications/))
      .toBeVisible();
  });
});
