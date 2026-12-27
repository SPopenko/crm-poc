import { render } from "vitest-browser-react";

import { CandidateCreateBasic } from "./CandidateCreate.stories";
import { page } from "vitest/browser";

const fillRequiredFields = async (
  screen: Awaited<ReturnType<typeof render>>,
) => {
  await screen.getByLabelText(/first name/i).fill("Ada");
  await screen.getByLabelText(/last name/i).fill("Lovelace");
  await screen.getByLabelText(/date of birth/i).fill("1990-05-01");
  await screen.getByLabelText(/citizenship/i).click();
  await screen.getByRole("option", { name: "Ukraine" }).click();
};

describe("CandidateCreate", () => {
  beforeAll(() => {
    page.viewport(1600, 900);
  });
  it("blocks saving and flags the missing required fields", async () => {
    const createMock = vi.fn().mockResolvedValue({ data: {} });
    const screen = await render(
      <CandidateCreateBasic silent dataProvider={{ create: createMock }} />,
    );

    await screen.getByLabelText(/first name/i).fill("Ada");
    await screen.getByRole("button", { name: /^save$/i }).click();

    await expect
      .element(screen.getByText("Required").first())
      .toBeInTheDocument();
    await expect(createMock).not.toBeCalled();
  });

  it("shows the candidate ID issued on save", async () => {
    const createMock = vi.fn().mockResolvedValue({
      data: { id: 9, candidate_code: "UA-104552-c" },
    });
    const screen = await render(
      <CandidateCreateBasic silent dataProvider={{ create: createMock }} />,
    );

    await fillRequiredFields(screen);
    await screen.getByRole("button", { name: /^save$/i }).click();

    await expect
      .element(screen.getByText("Candidate created: UA-104552-c"))
      .toBeInTheDocument();
  });

  it("shows empty email and phone placeholder inputs", async () => {
    const screen = await render(<CandidateCreateBasic />);

    await expect.element(screen.getByPlaceholder("Email")).toBeInTheDocument();
    await expect
      .element(screen.getByPlaceholder("Phone number"))
      .toBeInTheDocument();
  });

  it("does not submit empty email and phone entries", async () => {
    const createMock = vi
      .fn()
      .mockImplementation(async (resource: string, params: any) => {
        if (resource === "candidates") {
          return { data: { id: 1, ...params.data } as any };
        }
      });

    const screen = await render(
      <CandidateCreateBasic silent dataProvider={{ create: createMock }} />,
    );

    await expect.element(screen.getByPlaceholder("Email")).toBeInTheDocument();

    // Fill required fields only
    await fillRequiredFields(screen);

    await screen.getByRole("button", { name: /^save$/i }).click();

    await expect
      .poll(() => screen.getByText("Element created"))
      .toBeInTheDocument();
    await screen.getByLabelText("Close toast").click();

    await expect(createMock).toBeCalledTimes(1);

    await expect(createMock).toBeCalledWith(
      expect.anything(),
      expect.objectContaining({
        data: expect.objectContaining({
          email_jsonb: null,
          phone_jsonb: null,
        }),
      }),
    );
  });

  it("submits only filled email and phone entries, stripping empty ones", async () => {
    const createMock = vi.fn().mockResolvedValue({ data: {} });
    const screen = await render(
      <CandidateCreateBasic
        dataProvider={{
          create: createMock,
        }}
        silent
      />,
    );

    await expect.element(screen.getByPlaceholder("Email")).toBeInTheDocument();

    // Fill required fields
    await fillRequiredFields(screen);

    // Fill email but leave phone empty
    await screen.getByPlaceholder("Email").fill("ada@example.com");

    await screen.getByRole("button", { name: /^save$/i }).click();

    await expect.poll(() => createMock).toBeCalledTimes(1);

    expect(createMock).toBeCalledWith(
      expect.anything(),
      expect.objectContaining({
        data: expect.objectContaining({
          email_jsonb: [{ email: "ada@example.com", type: "Work" }],
          phone_jsonb: null,
        }),
      }),
    );
  });

  it("submits both email and phone when filled", async () => {
    const createMock = vi.fn().mockResolvedValue({ data: {} });

    const screen = await render(
      <CandidateCreateBasic
        silent
        dataProvider={{
          create: createMock,
        }}
      />,
    );

    await expect.element(screen.getByPlaceholder("Email")).toBeInTheDocument();

    // Fill required fields
    await fillRequiredFields(screen);

    // Fill both email and phone
    await screen.getByPlaceholder("Email").fill("ada@example.com");
    await screen.getByPlaceholder("Phone number").fill("+1234567890");

    await screen.getByRole("button", { name: /^save$/i }).click();

    await expect.poll(() => createMock).toBeCalledTimes(1);

    expect(createMock).toBeCalledWith(
      expect.anything(),
      expect.objectContaining({
        data: expect.objectContaining({
          email_jsonb: [{ email: "ada@example.com", type: "Work" }],
          phone_jsonb: [{ number: "+1234567890", type: "Work" }],
        }),
      }),
    );
  });
});
