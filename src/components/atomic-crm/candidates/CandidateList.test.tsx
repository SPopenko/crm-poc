import { render } from "vitest-browser-react";
import { page } from "vitest/browser";

import {
  AdminAccountManagerFilter,
  DesktopEmpty,
  DesktopManyTags,
  DesktopOldLocationFilter,
  DesktopSuccess,
  DesktopError,
  BulkTagButton,
  CitizenshipFilter,
  NonAdminAccountManagerFilter,
} from "./CandidateList.stories";
import {
  MobileSuccess,
  MobileWithLateTagFilter,
  MobileWithLocationFilter,
  MobileWithNameSearch,
} from "./CandidateList.mobile.stories";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("CandidateList", () => {
  it("renders an invite to create the first candidate when the app is empty", async () => {
    const screen = await render(<DesktopEmpty />);
    await expect
      .element(screen.getByRole("heading", { name: "No candidates found" }))
      .toBeInTheDocument();
    await expect
      .element(screen.getByText("It seems your candidate list is empty."))
      .toBeVisible();
  });

  it("renders candidates in a list", async () => {
    const screen = await render(<DesktopSuccess />);

    await expect
      .element(screen.getByText("Ada Lovelace", { exact: false }))
      .toBeVisible();
    await expect
      .element(screen.getByText("Grace Hopper", { exact: false }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("heading", { name: "No candidates found" }))
      .not.toBeInTheDocument();
  });

  it("renders an error notification when loading candidates fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const screen = await render(<DesktopError />);

    await expect
      .element(screen.getByText("Error loading candidates"))
      .toBeVisible();
  });

  it("applies an old location filter to the city too, and shows it", async () => {
    const screen = await render(<DesktopOldLocationFilter />);

    await expect
      .element(screen.getByPlaceholder("City or country"))
      .toHaveValue("new york");
    await expect
      .element(screen.getByText("Ada Lovelace", { exact: false }))
      .toBeVisible();
    await expect
      .element(screen.getByText("Grace Hopper", { exact: false }))
      .not.toBeInTheDocument();
  });

  it("offers every tag in a filter list that scrolls", async () => {
    const screen = await render(<DesktopManyTags />);

    const last = screen.getByRole("button", { name: "Tag 25" });
    await expect.element(last).toBeInTheDocument();
    const list = last.element().parentElement!;
    expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
    expect(getComputedStyle(list).overflowY).toBe("auto");
  });

  it("shows the bulk tag button only after selecting candidates", async () => {
    const screen = await render(<BulkTagButton />);

    await expect
      .element(screen.getByRole("button", { name: /^tag$/i }))
      .not.toBeInTheDocument();

    await expect
      .poll(() => getSelectionCheckboxes(screen.container).length)
      .toBe(2);

    const [selectionCheckbox] = getSelectionCheckboxes(screen.container);
    await selectionCheckbox.click();

    await expect
      .element(screen.getByRole("button", { name: /^tag$/i }))
      .toBeVisible();
  });

  it("adds an existing tag to selected candidates without duplicating it", async () => {
    const screen = await render(<BulkTagButton />);

    await expect
      .poll(() => getSelectionCheckboxes(screen.container).length)
      .toBe(2);

    const checkboxes = getSelectionCheckboxes(screen.container);
    await checkboxes[0].click();
    await checkboxes[1].click();

    await screen.getByRole("button", { name: /^tag$/i }).click();
    await screen.getByRole("button", { name: "VIP" }).click();

    await expect
      .element(screen.getByText("Tag added to 1 candidate"))
      .toBeInTheDocument();
    await expect
      .poll(() => screen.getByText("VIP").all().length)
      .toBeGreaterThanOrEqual(2);
    // close the notification
    await screen.getByRole("button", { name: /close/i }).click();
  });

  it("removes a tag from selected candidates when they all already have it", async () => {
    const screen = await render(<BulkTagButton />);

    await expect
      .poll(() => getSelectionCheckboxes(screen.container).length)
      .toBe(2);

    const checkboxes = getSelectionCheckboxes(screen.container);
    await checkboxes[0].click();
    await checkboxes[1].click();
    await screen.getByRole("button", { name: /^tag$/i }).click();
    await screen.getByRole("button", { name: "VIP" }).click();
    await expect
      .element(screen.getByText("Tag added to 1 candidate"))
      .toBeInTheDocument();
    await screen.getByRole("button", { name: /close/i }).click();

    await checkboxes[0].click();
    await checkboxes[1].click();
    await screen.getByRole("button", { name: /^tag$/i }).click();
    await screen.getByRole("button", { name: "VIP" }).click();

    await expect
      .element(screen.getByText("Tag removed from 2 candidates"))
      .toBeInTheDocument();
    await expect
      .poll(() => screen.getByRole("row").getByText("VIP").all().length)
      .toBe(0);
    await screen.getByRole("button", { name: /close/i }).click();
  });

  it("creates a new tag inline and applies it to the full selected list", async () => {
    const screen = await render(<BulkTagButton />);

    await expect
      .poll(() => getSelectionCheckboxes(screen.container).length)
      .toBe(2);

    const checkboxes = getSelectionCheckboxes(screen.container);
    await checkboxes[0].click();
    await checkboxes[1].click();

    await screen.getByRole("button", { name: /^Tag$/ }).click();
    await screen.getByRole("button", { name: /Create new tag/ }).click();

    await expect
      .element(
        screen.getByText(
          "Create a new tag and apply it to the selected candidates.",
        ),
      )
      .toBeVisible();

    await screen.getByLabelText("Tag name").fill("Prospect");
    await screen.getByRole("button", { name: /^Save$/ }).click();

    await expect
      .element(screen.getByText("Tag added to 2 candidates"))
      .toBeInTheDocument();
    await expect.element(screen.getByText("Prospect").first()).toBeVisible();
    // close the notification
    await screen.getByRole("button", { name: /close/i }).click();
  });

  it("imports candidates from a dialog with no resource to pick", async () => {
    const screen = await render(<DesktopEmpty />);

    await screen.getByRole("button", { name: "Import CSV" }).click();

    await expect
      .element(screen.getByRole("heading", { name: "Import candidates" }))
      .toBeVisible();
    await expect
      .element(screen.getByLabelText("Resource"))
      .not.toBeInTheDocument();
  });

  describe("candidate rows and citizenship filter", () => {
    beforeAll(async () => {
      await page.viewport(1600, 900);
    });

    it("shows the ID, civilian job and city of each candidate with their availability", async () => {
      const screen = await render(<CitizenshipFilter />);

      await expect
        .element(screen.getByText("UA-104552-c · Electrician · Kyiv"))
        .toBeVisible();
      await expect
        .element(screen.getByText("FN-000318-L · Paramedic · Porto"))
        .toBeVisible();
      await expect.element(screen.getByText("Available now")).toBeVisible();
    });

    it("keeps only foreign citizens when Foreign is picked, and everyone again when it is unpicked", async () => {
      const screen = await render(<CitizenshipFilter />);

      await screen.getByRole("button", { name: "Foreign" }).click();

      await expect
        .element(screen.getByText("João Silva", { exact: false }))
        .toBeVisible();
      await expect
        .element(screen.getByText("Oleh Kravets", { exact: false }))
        .not.toBeInTheDocument();

      await screen.getByRole("button", { name: "Foreign" }).click();

      await expect
        .element(screen.getByText("Oleh Kravets", { exact: false }))
        .toBeVisible();
    });
  });

  describe("account manager filter", () => {
    beforeAll(async () => {
      await page.viewport(1600, 900);
    });

    it("restricts the list to the candidates of the account manager an admin picks", async () => {
      const screen = await render(<AdminAccountManagerFilter />);

      await expect
        .element(screen.getByText("Ada Lovelace", { exact: false }))
        .toBeVisible();
      await expect
        .element(screen.getByText("Grace Hopper", { exact: false }))
        .toBeVisible();

      await screen.getByRole("button", { name: "Marie Curie" }).click();

      await expect
        .element(screen.getByText("Grace Hopper", { exact: false }))
        .toBeVisible();
      await expect
        .element(screen.getByText("Ada Lovelace", { exact: false }))
        .not.toBeInTheDocument();
    });

    it("brings every candidate back when the admin untoggles the account manager", async () => {
      const screen = await render(<AdminAccountManagerFilter />);

      await screen.getByRole("button", { name: "Marie Curie" }).click();
      await expect
        .element(screen.getByText("Ada Lovelace", { exact: false }))
        .not.toBeInTheDocument();

      await screen.getByRole("button", { name: "Marie Curie" }).click();

      await expect
        .element(screen.getByText("Ada Lovelace", { exact: false }))
        .toBeVisible();
      await expect
        .element(screen.getByText("Grace Hopper", { exact: false }))
        .toBeVisible();
    });

    it("keeps the current user out of the account manager list, offering only Me", async () => {
      const screen = await render(<AdminAccountManagerFilter />);

      await expect
        .element(screen.getByRole("button", { name: "Me" }))
        .toBeVisible();
      await expect
        .element(screen.getByRole("button", { name: "Jane Doe" }))
        .not.toBeInTheDocument();
    });

    it("offers no account manager list to a user who is not an admin", async () => {
      const screen = await render(<NonAdminAccountManagerFilter />);

      await expect
        .element(screen.getByRole("button", { name: "Me" }))
        .toBeVisible();
      await expect
        .element(screen.getByRole("button", { name: "Marie Curie" }))
        .not.toBeInTheDocument();
    });
  });

  describe("header on mobile", () => {
    beforeAll(async () => {
      await page.viewport(375, 667);
    });

    it("leaves name search to the global search, keeping filters", async () => {
      const screen = await render(<MobileSuccess />);

      await expect
        .element(screen.getByText("Ada Lovelace", { exact: false }))
        .toBeVisible();
      await expect
        .element(screen.getByRole("button", { name: "Search", exact: true }))
        .toBeVisible();
      await expect
        .element(screen.getByRole("button", { name: "Add filter" }))
        .toBeVisible();
      await expect.element(screen.getByRole("textbox")).not.toBeInTheDocument();
    });

    it("drops a name search it has no search box to show", async () => {
      const screen = await render(<MobileWithNameSearch />);

      await expect
        .element(screen.getByText("Ada Lovelace", { exact: false }))
        .toBeVisible();
      await expect
        .element(screen.getByText("Grace Hopper", { exact: false }))
        .toBeVisible();
    });

    it("shows a chip for a tag that sorts after the first ten", async () => {
      const screen = await render(<MobileWithLateTagFilter />);

      await expect
        .element(screen.getByRole("button", { name: "Tag 25" }))
        .toBeVisible();
    });

    it("shows the location filter as a chip that clears it", async () => {
      const screen = await render(<MobileWithLocationFilter />);
      await expect
        .element(screen.getByText("Ada Lovelace", { exact: false }))
        .toBeVisible();
      await expect
        .element(screen.getByText("Grace Hopper", { exact: false }))
        .not.toBeInTheDocument();

      await screen.getByRole("button", { name: "new york" }).click();

      await expect
        .element(screen.getByText("Grace Hopper", { exact: false }))
        .toBeVisible();
    });
  });

  describe("account manager filter on mobile", () => {
    beforeAll(() => {
      // Under the `md` breakpoint, so ResponsiveFilters renders its sheet, but
      // still wide enough for the desktop list itself: production serves
      // <CandidateListMobile> at phone widths, and this desktop list collapses its
      // name column to 0px there.
      page.viewport(700, 800);
    });

    it("picks an account manager from inside the filter sheet", async () => {
      const screen = await render(<AdminAccountManagerFilter />);

      await expect
        .element(screen.getByText("Ada Lovelace", { exact: false }))
        .toBeVisible();

      await screen.getByRole("button", { name: "Add filter" }).click();
      await screen.getByRole("button", { name: "Marie Curie" }).click();
      await screen.getByRole("button", { name: "Confirm" }).click();

      await expect
        .element(screen.getByText("Grace Hopper", { exact: false }))
        .toBeVisible();
      await expect
        .element(screen.getByText("Ada Lovelace", { exact: false }))
        .not.toBeInTheDocument();
    });
  });
});

const getSelectionCheckboxes = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('[data-slot="checkbox"]')).map(
    (element) => element as HTMLElement,
  );
