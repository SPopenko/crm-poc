import "@/index.css";
import { render } from "vitest-browser-react";
import { vi } from "vitest";
import { page } from "vitest/browser";
import { memoryStore } from "ra-core";
import { MemoryRouter } from "react-router";

import {
  buildCandidate,
  buildUnit,
  createCrmDb,
  createTestAuthProvider,
} from "@/test/StoryWrapper";
import { testI18nProvider } from "../providers/commons/i18nProvider";
import { createDataProvider } from "../providers/fakerest";
import { CRM } from "./CRM";

const renderApp = (authenticated: boolean, login = vi.fn()) =>
  render(
    <MemoryRouter>
      <CRM
        authProvider={{
          ...createTestAuthProvider(),
          checkAuth: async () => {
            if (!authenticated) throw new Error("signed out");
          },
          login,
        }}
        dataProvider={createDataProvider({ db: createCrmDb(), silent: true })}
        i18nProvider={testI18nProvider}
        store={memoryStore()}
      />
    </MemoryRouter>,
  );

describe("application wiring", () => {
  beforeEach(() => localStorage.clear());

  it("sends a signed-out visitor to the sign-in form and signs in with it", async () => {
    const login = vi.fn().mockResolvedValue(undefined);
    const screen = await renderApp(false, login);

    await screen
      .getByRole("textbox", { name: "Email" })
      .fill("ann@agency.test");
    await screen
      .getByLabelText("Password", { exact: false })
      .fill("secret-password");
    await screen.getByRole("button", { name: "Sign in" }).click();

    await expect
      .poll(() => login.mock.calls[0]?.[0])
      .toEqual({ email: "ann@agency.test", password: "secret-password" });
  });

  it("shows the recruiting sections to a signed-in user", async () => {
    const screen = await renderApp(true);

    for (const name of ["Dashboard", "Vacancies", "Candidates", "Units"]) {
      await expect
        .element(screen.getByRole("link", { name, exact: true }))
        .toBeVisible();
    }
  });

  it("keeps the configuration passed as props after signing out", async () => {
    let signedIn = true;
    const screen = await render(
      <MemoryRouter>
        <CRM
          title="Acme Recruiting"
          authProvider={{
            ...createTestAuthProvider(),
            checkAuth: async () => {
              if (!signedIn) throw new Error("signed out");
            },
            logout: async () => {
              signedIn = false;
            },
          }}
          dataProvider={createDataProvider({ db: createCrmDb(), silent: true })}
          i18nProvider={testI18nProvider}
          store={memoryStore()}
        />
      </MemoryRouter>,
    );
    await expect.element(screen.getByText("Acme Recruiting")).toBeVisible();

    await screen
      .getByRole("button", { name: /Jane Doe|Profile|account/i })
      .click();
    await screen.getByRole("menuitem", { name: "Logout" }).click();

    await expect
      .element(screen.getByRole("button", { name: "Sign in" }))
      .toBeVisible();
    await expect.element(screen.getByText("Acme Recruiting")).toBeVisible();
  });
});

const renderAt = async ([width, height]: [number, number], path: string) => {
  await page.viewport(width, height);
  // No MemoryRouter: the mobile layout needs the app's own data router
  window.location.hash = path;
  return render(
    <CRM
      authProvider={createTestAuthProvider()}
      dataProvider={createDataProvider({
        db: createCrmDb({
          units: [buildUnit({ id: 1, name: "Acme" })],
          candidates: [buildCandidate({ id: 1, unit_id: 1 })],
        }),
        silent: true,
      })}
      i18nProvider={testI18nProvider}
      store={memoryStore()}
    />,
  );
};

const PHONE: [number, number] = [390, 844];
const PHONE_ROTATED: [number, number] = [844, 390];

/** Whether the buttons are clear of the fixed bottom bar at the form's end */
const isAboveNavigation = (button: Element, navigation: Element) => {
  window.scrollTo(0, document.documentElement.scrollHeight);
  return (
    button.getBoundingClientRect().bottom <=
    navigation.getBoundingClientRect().top
  );
};

/** Lets a resize reach React before asserting that nothing changed */
const resize = async ([width, height]: [number, number]) => {
  await page.viewport(width, height);
  await new Promise((resolve) => setTimeout(resolve, 500));
};

describe("layout chosen at load", () => {
  beforeEach(() => localStorage.clear());
  afterAll(async () => {
    window.location.hash = "";
    await page.viewport(1280, 720);
  });

  it("keeps the note sheet and its text when a phone is rotated", async () => {
    const screen = await renderAt(PHONE, "/candidates/1/show");
    await screen.getByRole("button", { name: "Create" }).click();
    await screen.getByRole("menuitem", { name: "Note" }).click();
    const note = screen.getByRole("textbox", { name: /note/i });
    await note.fill("Call back on Monday");

    await resize(PHONE_ROTATED);

    await expect.element(note).toHaveValue("Call back on Monday");
  });

  it("keeps the candidate edit sheet when a phone is rotated", async () => {
    const screen = await renderAt(PHONE, "/candidates/1/show");
    await screen.getByRole("button", { name: "Edit" }).click();
    const firstName = screen.getByRole("textbox", { name: /first name/i });
    await firstName.fill("Augusta");

    await resize(PHONE_ROTATED);

    await expect.element(firstName).toHaveValue("Augusta");
  });

  it("leaves the overscroll gesture to the app whenever the layout is mobile", async () => {
    const overscroll = () =>
      getComputedStyle(document.documentElement).overscrollBehaviorY;
    await renderAt(PHONE, "/candidates/1/show");
    await expect.poll(overscroll).toBe("none");

    await resize(PHONE_ROTATED);

    expect(overscroll()).toBe("none");
  });

  it("keeps a desktop form when the window gets narrow", async () => {
    const screen = await renderAt([1280, 800], "/units/create");
    const name = screen.getByRole("textbox", { name: /^name/i });
    await name.fill("Northern office");

    await resize([700, 800]);

    await expect.element(name).toHaveValue("Northern office");
  });
});

describe("unit forms in the mobile app", () => {
  beforeEach(() => localStorage.clear());
  afterAll(async () => {
    window.location.hash = "";
    await page.viewport(1280, 720);
  });

  it("creates a unit and opens its page", async () => {
    const screen = await renderAt(PHONE, "/units/create");

    await screen
      .getByRole("textbox", { name: /^name/i })
      .fill("Northern office");
    const create = screen.getByRole("button", { name: "Create Unit" });
    const navigation = screen.getByRole("navigation").element();
    expect(isAboveNavigation(create.element(), navigation)).toBe(true);
    await create.click();

    await expect
      .element(screen.getByRole("heading", { name: "Northern office" }))
      .toBeVisible();
  });

  it("edits a unit from its page and returns to it", async () => {
    const screen = await renderAt(PHONE, "/units/1/show");

    await screen.getByRole("link", { name: "Edit" }).click();
    await screen.getByRole("textbox", { name: /^name/i }).fill("Acme Labs");
    const save = screen.getByRole("button", { name: "Save" });
    const navigation = screen.getByRole("navigation").element();
    for (const button of [
      save,
      screen.getByRole("button", { name: "Cancel" }),
    ]) {
      expect(isAboveNavigation(button.element(), navigation)).toBe(true);
    }
    await save.click();

    await expect
      .element(screen.getByRole("heading", { name: "Acme Labs" }))
      .toBeVisible();
  });
});
