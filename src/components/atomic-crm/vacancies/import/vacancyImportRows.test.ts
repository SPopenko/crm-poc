import * as Papa from "papaparse";

import unitsSample from "../../dataImport/units_sample.csv?raw";
import type { ImportRow } from "../../dataImport/types";
import { parseVacancyRows, type ImportLookups } from "./vacancyImportRows";
import vacanciesSample from "./vacancies_sample.csv?raw";

const parseCsv = (content: string) =>
  Papa.parse<ImportRow>(content, { header: true, skipEmptyLines: true }).data;

const lookups: ImportLookups = {
  units: [
    { id: 1, name: "Unit 101" },
    { id: 2, name: "Unit 207" },
  ],
  recruiters: [
    { id: 10, email: "iryna@example.com" },
    { id: 11, email: "taras@example.com" },
  ],
  existing: [{ unit_id: 1, title: "Surveyor" }],
  signedIn: { id: 10, administrator: true },
};

describe("parseVacancyRows", () => {
  it("trims values, matches the unit by name and treats an empty status as Active", () => {
    const { valid, rejected } = parseVacancyRows(
      [
        {
          title: "  Network technician ",
          unit: " unit 101 ",
          position_code: " 007007 ",
          skills: "networking; navigation",
          status: "",
          public: "no",
        },
      ],
      lookups,
    );

    expect(rejected).toEqual([]);
    expect(valid).toHaveLength(1);
    expect(valid[0].record).toMatchObject({
      title: "Network technician",
      unit_id: 1,
      status: "active",
      position_code: "007007",
      skills: ["networking", "navigation"],
      staff_id: null,
      is_public: false,
    });
  });

  it("rejects each bad row with its reason and still keeps the valid rows", () => {
    const { valid, rejected } = parseVacancyRows(
      [
        { title: "Office manager", unit: "Unit 177" },
        { title: "Cook", unit: "Unit 101", status: "Open" },
        { title: "", unit: "Unit 101" },
        { title: "Planner", unit: "" },
        {
          title: "Clerk",
          unit: "Unit 207",
          recruiter_email: "who@example.com",
        },
        { title: "Surveyor", unit: "Unit 101" },
        { title: "Driver", unit: "Unit 207", status: "Filled" },
      ],
      lookups,
    );

    expect(valid.map((row) => row.record.title)).toEqual(["Driver"]);
    expect(valid[0].record.status).toBe("filled");
    expect(rejected.map(({ row, code, value }) => [row, code, value])).toEqual([
      [2, "unit_not_found", "Unit 177"],
      [3, "status_invalid", "Open"],
      [4, "title_required", undefined],
      [5, "unit_required", undefined],
      [6, "recruiter_not_found", "who@example.com"],
      [7, "duplicate", undefined],
    ]);
  });

  it("accepts every row of the shipped sample once the units sample is imported", () => {
    const rows = parseCsv(vacanciesSample);

    const { valid, rejected } = parseVacancyRows(rows, {
      units: parseCsv(unitsSample).map((unit, index) => ({
        id: index + 1,
        name: String(unit.name),
      })),
      recruiters: [],
      existing: [],
      signedIn: { id: 1, administrator: false },
    });

    expect(rejected).toEqual([]);
    expect(valid).toHaveLength(rows.length);
    expect(rows).not.toHaveLength(0);
  });

  it("rejects a repeated row of the same file as a duplicate", () => {
    const { valid, rejected } = parseVacancyRows(
      [
        { title: "Planner", unit: "Unit 207" },
        { title: "planner", unit: "unit 207" },
      ],
      lookups,
    );

    expect(valid).toHaveLength(1);
    expect(rejected).toMatchObject([{ row: 3, code: "duplicate" }]);
  });

  it("lets a recruiter assign only themselves", () => {
    const recruiter = {
      ...lookups,
      signedIn: { id: 10, administrator: false },
    };

    const { valid, rejected } = parseVacancyRows(
      [
        {
          title: "Mine",
          unit: "Unit 101",
          recruiter_email: "IRYNA@example.com",
        },
        {
          title: "Theirs",
          unit: "Unit 101",
          recruiter_email: "taras@example.com",
        },
      ],
      recruiter,
    );

    expect(valid.map((row) => [row.record.title, row.record.staff_id])).toEqual(
      [["Mine", 10]],
    );
    expect(rejected).toMatchObject([{ row: 3, code: "recruiter_not_allowed" }]);
  });
});
