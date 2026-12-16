import { useDataProvider, type DataProvider } from "ra-core";
import { render } from "vitest-browser-react";
import { buildCompany, buildContact, StoryWrapper } from "@/test/StoryWrapper";
import type { Application, Contact, Job } from "../types";
import { ContactShow } from "./ContactShow";

const mockIsMobile = vi.hoisted(() => vi.fn(() => false));
vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: mockIsMobile,
}));

// Pipeline 1 ("Agency – tech") of the seeded pipelines: stage ids 1..8
const SOURCED = 1;
const SCREENING = 2;

const buildJob = (overrides: Partial<Job> = {}): Job => ({
  id: 1,
  title: "Senior React Engineer",
  company_id: 1,
  hiring_manager_id: null,
  job_type_id: 1,
  pipeline_id: 1,
  status: "active",
  location: "London",
  workplace: "hybrid",
  employment_type: "permanent",
  openings: 1,
  skills: [],
  sales_id: 0,
  opened_at: "2026-11-01",
  ...overrides,
});

const buildApplication = (
  overrides: Partial<Application> = {},
): Application => ({
  id: 1,
  job_id: 1,
  contact_id: 1,
  stage_id: SCREENING,
  stage_entered_at: new Date(Date.now() - 13 * 86_400_000).toISOString(),
  index: 0,
  sales_id: 0,
  ...overrides,
});

const candidate = (overrides: Partial<Contact> = {}) =>
  buildContact({
    id: 1,
    first_name: "Ricky",
    last_name: "Rice",
    contact_type: "candidate",
    title: "Frontend developer",
    current_company: "Globex",
    location: "Leeds, UK",
    city: "Leeds",
    civilian_job: "Warehouse operator",
    citizenship: "Colombia",
    date_of_birth: "1990-03-12",
    candidate_code: "FN-000213-K",
    document_type: "Passport",
    document_number: "AB123456",
    skills: ["React", "TypeScript"],
    expected_salary: 85000,
    available_from: "2020-01-01",
    phone_jsonb: [{ number: "+44 7700 900123", type: "Work" }],
    ...overrides,
  });

let dataProvider: DataProvider | null = null;
const DataProviderListener = () => {
  dataProvider = useDataProvider();
  return null;
};

const renderProfile = (data: Parameters<typeof StoryWrapper>[0]["data"]) =>
  render(
    <StoryWrapper data={data}>
      <DataProviderListener />
      <ContactShow resource="contacts" id={1} />
    </StoryWrapper>,
  );

describe("Candidate profile", () => {
  beforeEach(() => {
    mockIsMobile.mockReturnValue(false);
    dataProvider = null;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the candidate ID, civilian job, citizenship, age, city, availability and skills", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 16) });
    const screen = await renderProfile({ contacts: [candidate()] });

    await expect.element(screen.getByText("FN-000213-K")).toBeVisible();
    await expect
      .element(
        screen.getByText("Warehouse operator · citizen of Colombia · 36 years"),
      )
      .toBeVisible();
    await expect
      .element(screen.getByText("Leeds", { exact: true }))
      .toBeVisible();
    await expect.element(screen.getByText("Available now")).toBeVisible();
    await expect.element(screen.getByText("TypeScript")).toBeVisible();
    expect(screen.getByText(/Expects/).query()).toBeNull();
    expect(screen.getByRole("link", { name: "LinkedIn" }).query()).toBeNull();
    vi.useRealTimers();
  });

  it("flags the documents that are missing", async () => {
    const screen = await renderProfile({
      contacts: [candidate({ document_type: null, document_number: null })],
    });

    await expect
      .element(screen.getByText("Identity document: missing"))
      .toBeVisible();
    await expect.element(screen.getByText("Resume: missing")).toBeVisible();
  });

  it("shows availability unknown when no date is set", async () => {
    const screen = await renderProfile({
      contacts: [candidate({ available_from: null })],
    });

    await expect
      .element(screen.getByText("Availability unknown"))
      .toBeVisible();
  });

  it("opens wa.me with the phone digits and the composer typed WhatsApp", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const screen = await renderProfile({ contacts: [candidate()] });

    await screen.getByRole("link", { name: "WhatsApp" }).click();

    expect(open).toHaveBeenCalledWith(
      "https://wa.me/447700900123",
      "_blank",
      "noopener",
    );
    await expect
      .element(screen.getByRole("radio", { name: "WhatsApp" }))
      .toHaveAttribute("aria-checked", "true");
  });

  it("disables the actions whose data is missing", async () => {
    const screen = await renderProfile({
      contacts: [candidate({ phone_jsonb: [], linkedin_url: null })],
    });

    await expect
      .element(screen.getByRole("button", { name: "Call" }))
      .toBeDisabled();
    await expect
      .element(screen.getByRole("button", { name: "WhatsApp" }))
      .toBeDisabled();
    await expect
      .element(screen.getByRole("link", { name: "Email" }))
      .toHaveAttribute("href", "mailto:ada@example.com");
  });

  it("logs a call about a vacancy and shows it with its type and related vacancy", async () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    const screen = await renderProfile({
      contacts: [candidate()],
      companies: [buildCompany({ id: 1, name: "Initech" })],
      jobs: [buildJob()],
      applications: [buildApplication()],
    });

    await screen.getByRole("link", { name: "Call" }).click();
    await screen
      .getByPlaceholder("Add a note")
      .fill("Discussed the React role");
    await screen.getByRole("combobox", { name: "Related vacancy" }).click();
    await screen
      .getByRole("option", { name: "Senior React Engineer · Initech" })
      .click();
    await screen.getByRole("button", { name: "Add this note" }).click();

    await expect
      .element(screen.getByText("Call logged by you", { exact: false }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("img", { name: "Call" }))
      .toBeVisible();
    await expect
      .element(
        screen.getByRole("link", { name: "Senior React Engineer · Initech" }),
      )
      .toBeVisible();
    const { data: notes } = await dataProvider!.getList("contact_notes", {
      filter: { contact_id: 1 },
      pagination: { page: 1, perPage: 10 },
      sort: { field: "id", order: "ASC" },
    });
    expect(notes).toMatchObject([
      { type: "call", application_id: 1, text: "Discussed the React role" },
    ]);
  });

  it("shows notes, stage moves and interviews in one timeline, newest first", async () => {
    const screen = await renderProfile({
      contacts: [candidate()],
      companies: [buildCompany({ id: 1, name: "Initech" })],
      jobs: [buildJob()],
      applications: [buildApplication()],
      contact_notes: [
        {
          id: 1,
          contact_id: 1,
          text: "Called about documents",
          date: "2026-12-05T10:00:00Z",
          sales_id: 0,
          status: "cold",
          type: "call",
        },
      ],
      application_stage_changes: [
        {
          id: 1,
          application_id: 1,
          to_stage_name: "Screening call",
          changed_at: "2026-12-03T10:00:00Z",
        },
      ],
      interviews: [
        {
          id: 1,
          application_id: 1,
          scheduled_at: "2026-12-08T10:00:00Z",
          duration_minutes: 60,
          format: "video",
          status: "scheduled",
        },
      ],
    });

    const moved = screen.getByText(/Moved to Screening call/);
    await expect.element(moved).toBeVisible();
    await expect.element(screen.getByText(/Interview scheduled/)).toBeVisible();
    const text = document.body.textContent ?? "";
    expect(text.indexOf("Interview scheduled")).toBeLessThan(
      text.indexOf("Called about documents"),
    );
    expect(text.indexOf("Called about documents")).toBeLessThan(
      text.indexOf("Moved to Screening call"),
    );
  });

  it("lists the applications with their stage and time in stage", async () => {
    const screen = await renderProfile({
      contacts: [candidate()],
      companies: [buildCompany({ id: 1, name: "Initech" })],
      jobs: [buildJob()],
      applications: [buildApplication()],
    });

    await expect.element(screen.getByText("Applications (1)")).toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Senior React Engineer" }))
      .toBeVisible();
    await expect
      .element(screen.getByText("In this stage for 13d", { exact: false }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("combobox", { name: /Move Ricky Rice/ }))
      .toHaveValue(String(SCREENING));
    await expect
      .element(screen.getByRole("link", { name: "Open" }))
      .toHaveAttribute("href", "/jobs/1/show?application=1");
  });

  it("asks for a reason before moving an application to Rejected, as the board does", async () => {
    const screen = await renderProfile({
      contacts: [candidate()],
      jobs: [buildJob()],
      applications: [buildApplication()],
    });

    await screen
      .getByRole("combobox", { name: /Move Ricky Rice/ })
      .selectOptions("Rejected");

    await expect.element(screen.getByRole("dialog")).toBeVisible();
    const { data: application } = await dataProvider!.getOne("applications", {
      id: 1,
    });
    expect(application.stage_id).toBe(SCREENING);
  });

  it("adds the candidate to an open job in its entry stage", async () => {
    const screen = await renderProfile({
      contacts: [candidate()],
      companies: [buildCompany({ id: 1, name: "Initech" })],
      jobs: [
        buildJob({ id: 1, title: "Senior React Engineer" }),
        buildJob({ id: 2, title: "Closed role", status: "filled" }),
      ],
    });

    await screen.getByRole("button", { name: "Add to vacancy" }).click();
    await expect
      .element(screen.getByRole("option", { name: /Closed role/ }))
      .not.toBeInTheDocument();
    await screen
      .getByRole("combobox", { name: "Vacancy" })
      .selectOptions("Senior React Engineer · Initech");
    await screen
      .getByRole("dialog")
      .getByRole("button", { name: "Add to vacancy" })
      .click();

    await expect.element(screen.getByText("Applications (1)")).toBeVisible();
    const { data: applications } = await dataProvider!.getList("applications", {
      filter: { contact_id: 1 },
      pagination: { page: 1, perPage: 10 },
      sort: { field: "id", order: "ASC" },
    });
    expect(applications).toMatchObject([{ job_id: 1, stage_id: SOURCED }]);
  });

  it("lists the identity document and the resume under Documents", async () => {
    const screen = await renderProfile({
      contacts: [
        candidate({
          resume: { src: "https://example.com/cv.pdf", title: "cv.pdf" },
        }),
      ],
    });

    await expect.element(screen.getByText("Passport AB123456")).toBeVisible();
    expect(screen.getByText("Resume: missing").query()).toBeNull();
  });

  it("offers export and merge on the record", async () => {
    const screen = await renderProfile({ contacts: [candidate()] });

    await expect
      .element(screen.getByRole("button", { name: "Export candidate" }))
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: /Merge with/ }))
      .toBeVisible();
  });

  it("shows resume and consent in the aside", async () => {
    const screen = await renderProfile({
      contacts: [
        candidate({
          resume: { src: "https://example.com/cv.pdf", title: "cv.pdf" },
          resume_text: "Ten years of React",
          consent_legal_basis: "legitimate_interest",
          consent_date: "2026-01-15",
          source: "linkedin",
        }),
      ],
    });

    await expect
      .element(screen.getByRole("link", { name: "cv.pdf" }))
      .toHaveAttribute("href", "https://example.com/cv.pdf");
    await expect.element(screen.getByText("Legitimate interest")).toBeVisible();
    await screen.getByRole("button", { name: "View text" }).click();
    await expect.element(screen.getByText("Ten years of React")).toBeVisible();
  });

  it("shows a hiring manager the jobs they manage, without candidate sections", async () => {
    const screen = await renderProfile({
      contacts: [
        buildContact({
          id: 1,
          first_name: "Helen",
          last_name: "Hire",
          contact_type: "client_contact",
          company_id: 1,
        }),
      ],
      companies: [buildCompany({ id: 1, name: "Initech" })],
      jobs: [buildJob({ hiring_manager_id: 1 })],
    });

    await expect.element(screen.getByText("Jobs managed (1)")).toBeVisible();
    await expect
      .element(screen.getByRole("link", { name: "Senior React Engineer" }))
      .toBeVisible();
    expect(screen.getByText(/^Applications/).query()).toBeNull();
    expect(screen.getByText("Consent").query()).toBeNull();
    expect(screen.getByText("Availability unknown").query()).toBeNull();
  });
});
