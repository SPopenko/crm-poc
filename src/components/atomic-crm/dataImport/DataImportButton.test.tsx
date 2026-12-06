import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { useState } from "react";

import { createDataProvider } from "@/components/atomic-crm/providers/fakerest";
import type { Db } from "@/components/atomic-crm/providers/fakerest/dataGenerator/types";
import { createCrmDb, StoryWrapper } from "@/test/StoryWrapper";
import type { DataProvider } from "ra-core";
import { DataImportButton } from "./DataImportButton";
import { AllResources, SingleResource } from "./DataImportButton.stories";
import type { ImportRow, ProcessImportBatch } from "./types";
import { useCompanyImport } from "./useCompanyImport";

const mockIsMobile = vi.hoisted(() => vi.fn(() => false));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: mockIsMobile }));

const listAll = (dataProvider: DataProvider, resource: string) =>
  dataProvider.getList(resource, {
    filter: {},
    pagination: { page: 1, perPage: 25 },
    sort: { field: "id", order: "ASC" },
  });

/** Imports one batch on click, so a test controls when the import starts. */
const ImportHarness = ({
  rows,
  useImport,
}: {
  rows: ImportRow[];
  useImport: () => ProcessImportBatch;
}) => {
  const processBatch = useImport();
  const [status, setStatus] = useState("ready");
  return (
    <>
      <button
        onClick={() => {
          setStatus("running");
          processBatch(rows).then(
            () => setStatus("imported"),
            () => setStatus("failed"),
          );
        }}
      >
        run import
      </button>
      <span>{status}</span>
    </>
  );
};

/** Renders the harness on its own data provider, so each test owns its records. */
const renderImport = async (
  useImport: () => ProcessImportBatch,
  rows: ImportRow[],
  db?: Partial<Db>,
) => {
  const dataProvider = createDataProvider({
    db: createCrmDb(db),
    latency: 0,
    silent: true,
  });
  const screen = await render(
    <StoryWrapper dataProvider={dataProvider}>
      <ImportHarness useImport={useImport} rows={rows} />
    </StoryWrapper>,
  );
  return { dataProvider, screen };
};

/** A CSV file as the file input would hand it to the dialog. */
const csvFile = (name: string, lines: string[]) =>
  new File([lines.join("\n")], name, { type: "text/csv" });

describe("DataImportButton", () => {
  beforeEach(() => {
    mockIsMobile.mockReturnValue(false);
  });

  it("offers every importable resource in the dialog", async () => {
    const screen = await render(<AllResources />);

    await screen.getByRole("button", { name: "Import data" }).click();

    await expect
      .element(screen.getByRole("heading", { name: "Import data" }))
      .toBeVisible();

    await screen.getByLabelText("Resource").click();
    const options = screen.getByRole("listbox");

    await expect.element(options.getByText("Candidates")).toBeVisible();
    await expect.element(options.getByText("Clients")).toBeVisible();
  });

  it.each([
    ["contacts", "Import contacts"],
    ["companies", "Import companies"],
  ] as const)(
    "imports %s from a dialog with no resource to pick",
    async (resource, heading) => {
      const screen = await render(<SingleResource resource={resource} />);

      await screen.getByRole("button", { name: "Import CSV" }).click();

      await expect
        .element(screen.getByRole("heading", { name: heading }))
        .toBeVisible();
      await expect
        .element(screen.getByLabelText("Resource"))
        .not.toBeInTheDocument();
    },
  );

  it("offers the sample CSV of the imported resource", async () => {
    const screen = await render(<SingleResource resource="companies" />);

    await screen.getByRole("button", { name: "Import CSV" }).click();

    await expect
      .element(screen.getByRole("link", { name: "Download CSV sample" }))
      .toHaveAttribute("download", "crm_companies_sample.csv");
  });

  it("imports companies, mapping sector labels and numeric columns", async () => {
    const { dataProvider, screen } = await renderImport(useCompanyImport, [
      {
        name: "Acme",
        sector: "Information Technology",
        size: 50,
        city: "New York",
        website: "https://acme.example",
      },
      { name: "Globex", sector: "Not a sector", size: null, city: null },
    ]);

    await screen.getByRole("button", { name: "run import" }).click();
    await expect.element(screen.getByText("imported")).toBeVisible();

    const { data: companies } = await listAll(dataProvider, "companies");
    expect(companies).toHaveLength(2);
    expect(companies[0]).toMatchObject({
      city: "New York",
      name: "Acme",
      sector: "information-technology",
      // 50 employees falls in the "50-249 employees" bucket
      size: 250,
      website: "https://acme.example",
    });
    // An unknown sector is dropped rather than stored as a free-text value
    expect(companies[1].sector).toBeUndefined();
    expect(companies[1].size).toBeUndefined();
  });

  it("coerces an arbitrary company size into a renderable bucket", async () => {
    const { dataProvider, screen } = await renderImport(useCompanyImport, [
      { name: "Acme", size: 42 },
    ]);

    await screen.getByRole("button", { name: "run import" }).click();
    await expect.element(screen.getByText("imported")).toBeVisible();

    const { data: companies } = await listAll(dataProvider, "companies");
    // 42 employees is not a bucket id; it belongs to "10-49 employees"
    expect(companies[0].size).toBe(50);
  });

  it("keeps the leading zero of the text columns of a company CSV", async () => {
    const dataProvider = createDataProvider({
      db: createCrmDb(),
      latency: 0,
      silent: true,
    });
    const screen = await render(
      <StoryWrapper dataProvider={dataProvider}>
        <DataImportButton resource="companies" />
      </StoryWrapper>,
    );

    await screen.getByRole("button", { name: "Import CSV" }).click();
    await screen
      .getByLabelText("CSV File")
      .upload(
        csvFile("companies.csv", [
          "name,zipcode,phone_number,tax_identifier",
          "Acme,02134,0155123456,0123456789",
        ]),
      );
    await screen.getByRole("button", { name: "Start import" }).click();

    await expect.element(screen.getByText(/Import complete/)).toBeVisible();

    const { data: companies } = await listAll(dataProvider, "companies");
    expect(companies[0]).toMatchObject({
      phone_number: "0155123456",
      tax_identifier: "0123456789",
      zipcode: "02134",
    });
  });

  it("keeps the leading zero of the phone columns of a contact CSV", async () => {
    const dataProvider = createDataProvider({
      db: createCrmDb(),
      latency: 0,
      silent: true,
    });
    const screen = await render(
      <StoryWrapper dataProvider={dataProvider}>
        <DataImportButton resource="contacts" />
      </StoryWrapper>,
    );

    await screen.getByRole("button", { name: "Import CSV" }).click();
    await screen
      .getByLabelText("CSV File")
      .upload(
        csvFile("contacts.csv", [
          "first_name,last_name,phone_work,phone_home,phone_other",
          "Jane,Doe,0155123456,0033123456,0987654321",
        ]),
      );
    await screen.getByRole("button", { name: "Start import" }).click();

    await expect.element(screen.getByText(/Import complete/)).toBeVisible();

    const { data: contacts } = await listAll(dataProvider, "contacts");
    // Stored as numbers, these would lose their leading zero and stop matching
    // the `{ number: string }` the column declares
    expect(contacts[0].phone_jsonb).toEqual([
      { number: "0155123456", type: "Work" },
      { number: "0033123456", type: "Home" },
      { number: "0987654321", type: "Other" },
    ]);
  });

  it("reports as errors only the rows the backend refused", async () => {
    const dataProvider = createDataProvider({
      db: createCrmDb(),
      latency: 0,
      silent: true,
    });
    const screen = await render(
      <StoryWrapper
        dataProvider={{
          ...dataProvider,
          // `name` is NOT NULL in the database
          create: (resource, params) =>
            resource === "companies" && params.data.name === undefined
              ? Promise.reject(new Error("null value in column name"))
              : dataProvider.create(resource, params),
        }}
      >
        <DataImportButton resource="companies" />
      </StoryWrapper>,
    );

    await screen.getByRole("button", { name: "Import CSV" }).click();
    await screen
      .getByLabelText("CSV File")
      .upload(
        csvFile("companies.csv", [
          "name,city",
          "Acme,New York",
          ",Boston",
          "Globex,Paris",
        ]),
      );
    await screen.getByRole("button", { name: "Start import" }).click();

    // A rejected row used to fail the accounting of its whole batch, so users
    // re-imported a file whose records had in fact been created
    await expect
      .element(
        screen.getByText("Import complete. Imported 2 records, with 1 errors"),
      )
      .toBeVisible();

    const { data: companies } = await listAll(dataProvider, "companies");
    expect(companies.map(({ name }) => name)).toEqual(["Acme", "Globex"]);
  });
});
