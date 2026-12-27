import { onlineManager } from "@tanstack/react-query";
import { render } from "vitest-browser-react";
import { buildUnit, StoryWrapper } from "@/test/StoryWrapper";

import type { Db } from "../providers/fakerest/dataGenerator/types";
import { config } from "../root/config";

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

type Screen = Awaited<ReturnType<typeof open>>;

/** Answers every field of a Ukrainian application, `answers` replacing some */
const fillForm = async (screen: Screen, answers = {}) => {
  const values = {
    name: "Ana López",
    dob: "1994-03-12",
    phone: "+380 50 123 4567",
    document: "FX 482913",
    ...answers,
  };
  await screen.getByRole("textbox", { name: /Full name/ }).fill(values.name);
  await screen.getByLabelText(/Date of birth/).fill(values.dob);
  await screen.getByLabelText(/Phone/).fill(values.phone);
  await screen
    .getByRole("textbox", { name: /passport or ID card number/ })
    .fill(values.document);
  await screen.getByRole("checkbox").click();
};

const submit = (screen: Screen) =>
  screen.getByRole("button", { name: "Submit application" }).click();

describe("public application form with a backend", () => {
  const openVacancy = {
    id: 1,
    title: "Logistics coordinator",
    unit_name: "Unit North",
    who_can_apply: null,
  };
  const reply = (status: number, body: unknown) =>
    new Response(typeof body === "string" ? body : JSON.stringify(body), {
      status,
    });
  const apply = vi.fn<(method: string) => Promise<Response>>();
  const posts = () => apply.mock.calls.filter(([method]) => method === "POST");

  beforeEach(() => {
    config.supabaseUrl = "http://backend.test";
    const realFetch = window.fetch.bind(window);
    vi.spyOn(window, "fetch").mockImplementation((input, init) =>
      String(input).startsWith("http://backend.test")
        ? apply(init?.method ?? "GET")
        : realFetch(input, init),
    );
    apply.mockReset();
    apply.mockImplementation(async () => reply(200, openVacancy));
  });

  afterEach(() => {
    delete config.supabaseUrl;
    onlineManager.setOnline(true);
    vi.restoreAllMocks();
  });

  it("marks each value the server would refuse and sends nothing", async () => {
    const screen = await open("vacancy=1&lang=en");
    await fillForm(screen, {
      name: "-Ana",
      dob: `${new Date().getFullYear()}-01-01`,
      document: "КВ №123456",
    });

    await submit(screen);

    for (const field of [/Full name/, /Date of birth/, /ID card number/]) {
      const input = screen.getByLabelText(field);
      await expect.element(input).toHaveAttribute("aria-invalid", "true");
      await expect
        .element(input)
        .toHaveAccessibleName(/Please check this value/);
    }
    await expect
      .element(screen.getByLabelText(/Phone/))
      .toHaveAttribute("aria-invalid", "false");
    expect(posts()).toHaveLength(0);
  });

  it("marks the fields named by a 422 instead of a general failure", async () => {
    const screen = await open("vacancy=1&lang=en");
    await fillForm(screen);
    apply.mockImplementation(async () =>
      reply(422, {
        errors: { document_number: "invalid", phone: "required" },
      }),
    );

    await submit(screen);

    await expect
      .element(screen.getByLabelText(/ID card number/))
      .toHaveAccessibleName(/Please check this value/);
    await expect
      .element(screen.getByLabelText(/Phone/))
      .toHaveAccessibleName(/This field is required/);
    await expect
      .element(screen.getByText(/Something went wrong/))
      .not.toBeInTheDocument();
  });

  it.each([
    ["names only hidden keys", { errors: { spam: "rejected" } }],
    ["cannot be read", "not json"],
  ])("shows a general failure when a 422 %s", async (_case, body) => {
    const screen = await open("vacancy=1&lang=en");
    await fillForm(screen);
    apply.mockImplementation(async () => reply(422, body));

    await submit(screen);

    await expect
      .element(screen.getByText(/Something went wrong/))
      .toBeVisible();
    await expect.element(screen.getByText(/spam/)).not.toBeInTheDocument();
  });

  it("retries a failed load, then offers to try again", async () => {
    apply.mockImplementation(async () => reply(500, {}));
    const screen = await open("vacancy=1&lang=en");

    await expect
      .element(screen.getByRole("alert"))
      .toHaveTextContent(
        "Something went wrong. Please try again in a few minutes.",
      );
    expect(apply.mock.calls.length).toBeGreaterThan(1);

    apply.mockImplementation(async () => reply(200, openVacancy));
    await screen.getByRole("button", { name: "Try again" }).click();

    await expect
      .element(screen.getByRole("textbox", { name: /Full name/ }))
      .toBeVisible();
  });

  it("offers to try again when the device is offline", async () => {
    onlineManager.setOnline(false);
    apply.mockRejectedValue(new TypeError("Failed to fetch"));
    const screen = await open("vacancy=1&lang=en");

    await expect
      .element(screen.getByRole("button", { name: "Try again" }))
      .toBeVisible();
  });

  it("says the vacancy is closed on not found, without retrying", async () => {
    apply.mockImplementation(async () => reply(404, {}));
    const screen = await open("vacancy=1&lang=en");

    await expect
      .element(screen.getByText(/not open for applications/))
      .toBeVisible();
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it.each(["abc", "0", "1.5", "1e20"])(
    "says the vacancy is closed for the link id %s",
    async (id) => {
      const screen = await open(`vacancy=${id}&lang=en`);

      await expect
        .element(screen.getByText(/not open for applications/))
        .toBeVisible();
      expect(apply).not.toHaveBeenCalled();
    },
  );
});
