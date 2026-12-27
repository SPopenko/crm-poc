import { useState } from "react";
import { render } from "vitest-browser-react";
import { page } from "vitest/browser";
import type { CreateParams, DataProvider } from "ra-core";
import { describe, expect, it } from "vitest";

import { buildCandidate, StoryWrapper } from "@/test/StoryWrapper";
import type { BatchResult } from "../misc/usePapaParse";
import {
  type CandidateImportSchema,
  useCandidateImport,
} from "./useCandidateImport";

const row = (
  overrides: Partial<CandidateImportSchema>,
): CandidateImportSchema =>
  ({
    first_name: "Ada",
    last_name: "Lovelace",
    ...overrides,
  }) as CandidateImportSchema;

const Harness = ({ rows }: { rows: CandidateImportSchema[] }) => {
  const processBatch = useCandidateImport();
  const [result, setResult] = useState<BatchResult | null>(null);
  return (
    <>
      <button onClick={async () => setResult(await processBatch(rows))}>
        run import
      </button>
      {result && <output data-testid="result">{JSON.stringify(result)}</output>}
    </>
  );
};

const renderImport = (rows: CandidateImportSchema[]) => {
  const created: Record<string, unknown>[] = [];
  const dataProvider = {
    create: (async (resource: string, { data }: CreateParams) => {
      if (resource === "candidates") created.push(data);
      return { data: { ...data, id: created.length + 100 } };
    }) as DataProvider["create"],
  };
  render(
    <StoryWrapper
      dataProvider={dataProvider}
      data={{
        candidates: [buildCandidate({ id: 1, document_number: "XY 998877" })],
      }}
    >
      <Harness rows={rows} />
    </StoryWrapper>,
  );
  return created;
};

describe("candidate CSV import", () => {
  it("maps the candidate columns, flags a shared document number and reports the refused row", async () => {
    const created = renderImport([
      row({
        first_name: "Grace",
        last_name: "Hopper",
        citizenship: "PL",
        document_number: "xy-998877",
        date_of_birth: "1990-04-12",
      }),
      row({ last_name: "" }),
    ]);

    await page.getByRole("button", { name: "run import" }).click();

    const output = page.getByTestId("result");
    await expect.poll(() => output.element().textContent).toContain("created");
    const result = JSON.parse(output.element().textContent ?? "{}");
    expect(result.created).toBe(1);
    expect(result.duplicates).toBe(1);
    expect(result.errors).toEqual([
      { index: 1, message: "First name and last name are required" },
    ]);
    expect(created[0]).toMatchObject({
      citizenship: "PL",
      document_number: "xy-998877",
      date_of_birth: "1990-04-12",
    });
  });
});
