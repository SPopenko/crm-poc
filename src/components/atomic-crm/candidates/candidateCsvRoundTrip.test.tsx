import type { DataProvider } from "ra-core";
import jsonExport from "jsonexport/dist";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

import { escapeCsvRecord } from "@/lib/csv";
import { buildCandidate, createCrmDb, StoryWrapper } from "@/test/StoryWrapper";
import { DataImportButton } from "../dataImport/DataImportButton";
import { createDataProvider } from "../providers/fakerest";
import type { Candidate } from "../types";
import { toExportedCandidate } from "./candidatesExporter";

/** The CSV text the export would download for these rows */
const toCsv = (rows: object[]) =>
  new Promise<string>((resolve, reject) => {
    jsonExport(
      rows.map(escapeCsvRecord) as object[],
      {},
      (error: unknown, csv: string) => (error ? reject(error) : resolve(csv)),
    );
  });

/** Imports a CSV through the dialog and returns the candidates it added */
const importCsv = async (csv: string, existing: Candidate[] = []) => {
  const dataProvider: DataProvider = createDataProvider({
    db: createCrmDb({ candidates: existing }),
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
    .upload(new File([csv], "candidates.csv", { type: "text/csv" }));
  await screen.getByRole("button", { name: "Start import" }).click();
  await expect.element(screen.getByText(/Import complete/)).toBeVisible();

  const { data } = await dataProvider.getList<Candidate>("candidates", {
    filter: {},
    pagination: { page: 1, perPage: 25 },
    sort: { field: "id", order: "ASC" },
  });
  return { dataProvider, imported: data.slice(existing.length) };
};

const byValue = <T,>(items: T[]) =>
  [...items].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));

describe("candidate CSV export and import", () => {
  it("keeps every phone and email with its type", async () => {
    const candidate = buildCandidate({
      phone_jsonb: [
        { number: "+380 50 111 11 11", type: "Mobile" },
        { number: "0672222222", type: "Mobile" },
        { number: "+380 44 333 33 33", type: "Work" },
        { number: "0504444444" } as Candidate["phone_jsonb"][number],
      ],
      email_jsonb: [
        { email: "ada@work.example", type: "Work" },
        { email: "ada2@work.example", type: "Work" },
        { email: "ada@mobile.example", type: "Mobile" },
        { email: "ada@else.example", type: "Pager" as "Other" },
      ],
    });
    const row = toExportedCandidate(candidate, {}, {});

    expect(row).toMatchObject({
      phone_mobile: "+380 50 111 11 11; 0672222222",
      phone_work: "+380 44 333 33 33",
      phone_other: "0504444444",
      email_work: "ada@work.example; ada2@work.example",
      email_mobile: "ada@mobile.example",
      email_other: "ada@else.example",
    });

    const { imported } = await importCsv(await toCsv([row]));

    expect(byValue(imported[0].phone_jsonb)).toEqual(
      byValue([
        { number: "+380 50 111 11 11", type: "Mobile" },
        { number: "0672222222", type: "Mobile" },
        { number: "+380 44 333 33 33", type: "Work" },
        { number: "0504444444", type: "Other" },
      ]),
    );
    expect(byValue(imported[0].email_jsonb)).toEqual(
      byValue([
        { email: "ada@work.example", type: "Work" },
        { email: "ada2@work.example", type: "Work" },
        { email: "ada@mobile.example", type: "Mobile" },
        { email: "ada@else.example", type: "Other" },
      ]),
    );
  });

  it("reads a file with the old columns as before, keeping a comma in a number", async () => {
    const { imported } = await importCsv(
      [
        "first_name,last_name,email_work,phone_work",
        'Jane,Doe,jane@doe.example,"(415) 293-3313, ext 4"',
      ].join("\n"),
    );

    expect(imported[0].phone_jsonb).toEqual([
      { number: "(415) 293-3313, ext 4", type: "Work" },
    ]);
    expect(imported[0].email_jsonb).toEqual([
      { email: "jane@doe.example", type: "Work" },
    ]);
  });

  it.each([
    ["phone_mobile", "0671234567"],
    ["phone_work", "0440000000; 0671234567"],
  ])("flags a duplicate matched through %s", async (column, cell) => {
    const { dataProvider, imported } = await importCsv(
      [`first_name,last_name,${column}`, `Jane,Doe,${cell}`].join("\n"),
      [
        buildCandidate({
          phone_jsonb: [{ number: "0671234567", type: "Mobile" }],
        }),
      ],
    );

    const { data: tags } = await dataProvider.getMany("tags", {
      ids: imported[0].tags,
    });
    expect(tags.map(({ name }) => name)).toEqual(["possible-duplicate"]);
  });
});
