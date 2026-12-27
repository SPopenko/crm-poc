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
  const { processBatch } = useCandidateImport();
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

const runImport = async () => {
  await page.getByRole("button", { name: "run import" }).click();
  const output = page.getByTestId("result");
  await expect.poll(() => output.element().textContent).toContain("created");
  return JSON.parse(output.element().textContent ?? "{}");
};

describe("candidate CSV import", () => {
  it.each(["first_seen", "last_seen"] as const)(
    "refuses only the row whose %s cannot be read, naming the value",
    async (column) => {
      const created = renderImport([
        row({ [column]: "2024-07-01T11:54:49.95+00:00" }),
        row({ [column]: "31.12.2024" }),
        row({ [column]: "2024-07-01" }),
      ]);

      const result = await runImport();

      expect(result.created).toBe(2);
      expect(result.errors).toEqual([
        { index: 1, message: `Invalid ${column} "31.12.2024"` },
      ]);
      expect(created.map((data) => data[column])).toEqual([
        "2024-07-01T11:54:49.950Z",
        "2024-07-01T00:00:00.000Z",
      ]);
    },
  );

  it("keeps the consent columns and leaves empty ones empty", async () => {
    const created = renderImport([
      row({
        consent_legal_basis: "legitimate_interest",
        consent_date: "2025-03-04",
        consent_source: "Job fair",
      }),
      row({ consent_legal_basis: "", consent_date: "", consent_source: "" }),
    ]);

    const result = await runImport();

    expect(result).toMatchObject({ created: 2, errors: [] });
    expect(created[0]).toMatchObject({
      consent_legal_basis: "legitimate_interest",
      consent_date: "2025-03-04",
      consent_source: "Job fair",
    });
    expect(created[1].consent_legal_basis).toBeUndefined();
    expect(created[1].consent_date).toBeUndefined();
    expect(created[1].consent_source).toBe("CSV import");
  });

  it("refuses only the row with an unknown consent basis or a bad consent date", async () => {
    const created = renderImport([
      row({ consent_legal_basis: "verbal" }),
      row({ consent_date: "2025-02-31" }),
      row({ consent_legal_basis: "contract" }),
    ]);

    const result = await runImport();

    expect(result.created).toBe(1);
    expect(result.errors).toEqual([
      { index: 0, message: 'Invalid consent legal basis "verbal"' },
      { index: 1, message: 'Invalid consent date "2025-02-31"' },
    ]);
    expect(created[0]).toMatchObject({ consent_legal_basis: "contract" });
  });

  it("imports numeric and boolean unit, tags and skills cells as text", async () => {
    const created = renderImport([
      row({
        unit: 93 as unknown as string,
        tags: true as unknown as string,
        skills: 93 as unknown as string,
      }),
    ]);

    const result = await runImport();

    expect(result).toMatchObject({ created: 1, errors: [] });
    expect(created[0]).toMatchObject({
      current_company: "93",
      skills: ["93"],
    });
    expect(created[0].tags).toHaveLength(1);
  });

  it("stores the employer of older columns as current_company, which wins when filled", async () => {
    const created = renderImport([
      row({ unit: "North Unit", unit_name: "Ignored" }),
      row({ unit_name: "South Unit" }),
      row({ current_company: "Acme", unit: "Ignored" }),
      { ...row({}), unit_id: "7" } as CandidateImportSchema,
    ]);

    await runImport();

    expect(created.map(({ current_company }) => current_company)).toEqual([
      "North Unit",
      "South Unit",
      "Acme",
      undefined,
    ]);
    expect(created.every((data) => !("unit_id" in data))).toBe(true);
  });

  it("imports a row of an older file that still has an expected_salary column", async () => {
    const created = renderImport([
      { ...row({}), expected_salary: "85000" } as CandidateImportSchema,
    ]);

    const result = await runImport();

    expect(result).toMatchObject({ created: 1, errors: [] });
    expect(created[0]).not.toHaveProperty("expected_salary");
  });

  it("does not flag the corrected row after a refused one with the same phone", async () => {
    const created = renderImport([
      row({ phone_mobile: "555 010 9999", consent_legal_basis: "GDPR" }),
      row({ phone_mobile: "555 010 9999", tags: "a, a" }),
    ]);

    const result = await runImport();

    expect(result.duplicates).toBe(0);
    expect(created.map(({ tags }) => (tags as unknown[]).length)).toEqual([1]);
  });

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
