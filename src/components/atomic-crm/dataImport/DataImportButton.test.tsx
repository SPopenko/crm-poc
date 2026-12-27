import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";
import { useState } from "react";

import { createDataProvider } from "@/components/atomic-crm/providers/fakerest";
import type { Db } from "@/components/atomic-crm/providers/fakerest/dataGenerator/types";
import { createCrmDb, StoryWrapper } from "@/test/StoryWrapper";
import type { DataProvider } from "ra-core";
import testCandidates from "../../../../test-data/candidates.csv?raw";
import candidatesSample from "../candidates/candidates_export.csv?raw";
import unitsSample from "./units_sample.csv?raw";
import { DataImportButton } from "./DataImportButton";
import { AllResources, SingleResource } from "./DataImportButton.stories";
import type { ImportRow, ProcessImportBatch } from "./types";
import { useUnitImport } from "./useUnitImport";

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
    await expect.element(options.getByText("Units")).toBeVisible();
  });

  it.each([
    ["candidates", "Import candidates"],
    ["units", "Import units"],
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
    const screen = await render(<SingleResource resource="units" />);

    await screen.getByRole("button", { name: "Import CSV" }).click();

    await expect
      .element(screen.getByRole("link", { name: "Download CSV sample" }))
      .toHaveAttribute("download", "crm_units_sample.csv");
  });

  it("imports units, ignoring removed columns", async () => {
    const { dataProvider, screen } = await renderImport(useUnitImport, [
      {
        name: "Acme",
        size: 50,
        city: "New York",
        website: "https://acme.example",
      },
      { name: "Globex", size: null, city: null },
    ]);

    await screen.getByRole("button", { name: "run import" }).click();
    await expect.element(screen.getByText("imported")).toBeVisible();

    const { data: units } = await listAll(dataProvider, "units");
    expect(units).toHaveLength(2);
    expect(units[0]).toMatchObject({
      city: "New York",
      name: "Acme",
      website: "https://acme.example",
    });
    // A column the unit form no longer has is not stored
    expect(units[0].size).toBeUndefined();
  });

  it("stores the type by value or label, the region and the notes", async () => {
    const { dataProvider, screen } = await renderImport(useUnitImport, [
      {
        name: "Unit 101",
        unit_type: "regional-office",
        region: "Kyiv",
        notes: "Reachable on weekdays",
      },
      { name: "Unit 207", unit_type: "Field unit" },
      { name: "Unit 303", unit_type: "" },
    ]);

    await screen.getByRole("button", { name: "run import" }).click();
    await expect.element(screen.getByText("imported")).toBeVisible();

    const { data: units } = await listAll(dataProvider, "units");
    expect(units.map(({ unit_type }) => unit_type)).toEqual([
      "regional-office",
      "field-unit",
      undefined,
    ]);
    expect(units[0]).toMatchObject({
      region: "Kyiv",
      notes: "Reachable on weekdays",
    });
  });

  it("refuses only the row with an unknown unit type and names it", async () => {
    const dataProvider = createDataProvider({
      db: createCrmDb(),
      latency: 0,
      silent: true,
    });
    const screen = await render(
      <StoryWrapper dataProvider={dataProvider}>
        <DataImportButton resource="units" />
      </StoryWrapper>,
    );

    await screen.getByRole("button", { name: "Import CSV" }).click();
    await screen
      .getByLabelText("CSV File")
      .upload(
        csvFile("units.csv", [
          "name,unit_type",
          "Unit 101,field-unit",
          "Unit 207,Depot",
        ]),
      );
    await screen.getByRole("button", { name: "Start import" }).click();

    await expect
      .element(
        screen.getByText("Import complete. Imported 1 records, with 1 errors"),
      )
      .toBeVisible();
    await expect
      .element(screen.getByText(/Row 3: Unknown unit type "Depot"/))
      .toBeVisible();

    const { data: units } = await listAll(dataProvider, "units");
    expect(units.map(({ name }) => name)).toEqual(["Unit 101"]);
  });

  it.each([
    ["units", "units_sample.csv", unitsSample, 2],
    ["candidates", "candidates_export.csv", candidatesSample, 2],
    ["candidates", "test-data/candidates.csv", testCandidates, 200],
  ] as const)(
    "imports the shipped %s file %s with no refused row",
    async (resource, fileName, content, rowCount) => {
      const dataProvider = createDataProvider({
        db: createCrmDb(),
        latency: 0,
        silent: true,
      });
      const screen = await render(
        <StoryWrapper dataProvider={dataProvider}>
          <DataImportButton resource={resource} />
        </StoryWrapper>,
      );

      await screen.getByRole("button", { name: "Import CSV" }).click();
      await screen
        .getByLabelText("CSV File")
        .upload(new File([content], fileName, { type: "text/csv" }));
      await screen.getByRole("button", { name: "Start import" }).click();

      await expect
        .element(
          screen.getByText(
            `Import complete. Imported ${rowCount} records, with 0 errors`,
          ),
          { timeout: 60_000 },
        )
        .toBeVisible();

      const { data: tags } = await listAll(dataProvider, "tags");
      expect(tags.map(({ name }) => name)).not.toContain("possible-duplicate");
    },
    90_000,
  );

  it("keeps the leading zero of the text columns of a unit CSV", async () => {
    const dataProvider = createDataProvider({
      db: createCrmDb(),
      latency: 0,
      silent: true,
    });
    const screen = await render(
      <StoryWrapper dataProvider={dataProvider}>
        <DataImportButton resource="units" />
      </StoryWrapper>,
    );

    await screen.getByRole("button", { name: "Import CSV" }).click();
    await screen
      .getByLabelText("CSV File")
      .upload(csvFile("units.csv", ["name,phone_number", "Acme,0155123456"]));
    await screen.getByRole("button", { name: "Start import" }).click();

    await expect.element(screen.getByText(/Import complete/)).toBeVisible();

    const { data: units } = await listAll(dataProvider, "units");
    expect(units[0]).toMatchObject({
      phone_number: "0155123456",
    });
  });

  it("keeps the leading zero of the phone columns of a candidate CSV", async () => {
    const dataProvider = createDataProvider({
      db: createCrmDb(),
      latency: 0,
      silent: true,
    });
    const screen = await render(
      <StoryWrapper dataProvider={dataProvider}>
        <DataImportButton resource="candidates" />
      </StoryWrapper>,
    );

    await screen.getByRole("button", { name: "Import CSV" }).click();
    await screen
      .getByLabelText("CSV File")
      .upload(
        csvFile("candidates.csv", [
          "first_name,last_name,phone_work,phone_home,phone_other",
          "Jane,Doe,0155123456,0033123456,0987654321",
        ]),
      );
    await screen.getByRole("button", { name: "Start import" }).click();

    await expect.element(screen.getByText(/Import complete/)).toBeVisible();

    const { data: candidates } = await listAll(dataProvider, "candidates");
    // Stored as numbers, these would lose their leading zero and stop matching
    // the `{ number: string }` the column declares
    expect(candidates[0].phone_jsonb).toEqual([
      { number: "0155123456", type: "Work" },
      { number: "0033123456", type: "Home" },
      { number: "0987654321", type: "Other" },
    ]);
  });

  it("looks tags up again on the next import, and creates no unit", async () => {
    const dataProvider = createDataProvider({
      db: createCrmDb(),
      latency: 0,
      silent: true,
    });
    const screen = await render(
      <StoryWrapper dataProvider={dataProvider}>
        <DataImportButton resource="candidates" />
      </StoryWrapper>,
    );
    // more rows than one batch
    const rows = 11;
    const file = csvFile("candidates.csv", [
      "first_name,last_name,unit,tags",
      ...Array.from(
        { length: rows },
        (_, index) => `Jane,Doe${index},Acme,priority`,
      ),
    ]);
    const importFile = async (expectedCandidates: number) => {
      await screen.getByRole("button", { name: "Import CSV" }).click();
      await screen.getByLabelText("CSV File").upload(file);
      await screen.getByRole("button", { name: "Start import" }).click();
      await expect
        .poll(
          async () => (await listAll(dataProvider, "candidates")).data.length,
        )
        .toBe(expectedCandidates);
      await expect
        .element(screen.getByRole("button", { name: "Import CSV" }))
        .toBeEnabled();
    };

    await importFile(rows);
    const { data: tags } = await listAll(dataProvider, "tags");
    expect(tags).toHaveLength(1);
    await dataProvider.delete("tags", { id: tags[0].id });

    await importFile(rows * 2);

    const { data: units } = await listAll(dataProvider, "units");
    const { data: newTags } = await listAll(dataProvider, "tags");
    expect(units).toHaveLength(0);
    expect(newTags).toHaveLength(1);
    const { data: candidates } = await listAll(dataProvider, "candidates");
    expect(candidates.slice(rows)).toEqual(
      Array.from({ length: rows }, () =>
        expect.objectContaining({
          current_company: "Acme",
          tags: [newTags[0].id],
        }),
      ),
    );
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
            resource === "units" && params.data.name === undefined
              ? Promise.reject(new Error("null value in column name"))
              : dataProvider.create(resource, params),
        }}
      >
        <DataImportButton resource="units" />
      </StoryWrapper>,
    );

    await screen.getByRole("button", { name: "Import CSV" }).click();
    await screen
      .getByLabelText("CSV File")
      .upload(
        csvFile("units.csv", [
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

    const { data: units } = await listAll(dataProvider, "units");
    expect(units.map(({ name }) => name)).toEqual(["Acme", "Globex"]);
  });
});
