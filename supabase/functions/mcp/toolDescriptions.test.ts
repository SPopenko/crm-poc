import { readFileSync } from "node:fs";
import { MUTATE_DESCRIPTION, QUERY_DESCRIPTION } from "./toolDescriptions.ts";
import { prepareRead, prepareWrite } from "./validateSql.ts";

const examplesOf = (description: string) =>
  [...description.matchAll(/^- "(.*)"$/gm)].map((match) => match[1]);

const columnsOf = (table: string) => {
  const schema = readFileSync(
    new URL("../../schemas/01_tables.sql", import.meta.url),
    "utf8",
  );
  const body = schema
    .split(`create table public.${table} (`)[1]
    .split("\n);")[0];
  return body.split("\n").map((line) => line.trim().split(" ")[0]);
};

describe("SQL examples of the tool descriptions", () => {
  it.each([
    ["query", QUERY_DESCRIPTION, prepareRead],
    ["mutate", MUTATE_DESCRIPTION, prepareWrite],
  ])("%s examples pass the validator", (_tool, description, prepare) => {
    const examples = examplesOf(description);

    expect(examples.length).toBeGreaterThan(0);
    for (const sql of examples) {
      expect(prepare(sql), sql).not.toHaveProperty("error");
      expect(sql).not.toContain("auth.uid()");
    }
  });

  it("filters by the current user with the staff id", () => {
    expect(QUERY_DESCRIPTION).not.toContain("auth.uid()");
    expect(MUTATE_DESCRIPTION).not.toContain("auth.uid()");
    expect(
      examplesOf(QUERY_DESCRIPTION).some((sql) =>
        sql.includes("staff_id = current_staff_id()"),
      ),
    ).toBe(true);
  });

  it("inserts only into columns that exist", () => {
    const inserts = examplesOf(MUTATE_DESCRIPTION).flatMap((sql) => {
      const match = sql.match(/^INSERT INTO (\w+) \(([^)]*)\)/);
      return match ? [match] : [];
    });

    expect(inserts.length).toBeGreaterThan(0);
    for (const [sql, table, columns] of inserts) {
      for (const column of columns.split(",")) {
        expect(columnsOf(table), sql).toContain(column.trim());
      }
    }
  });
});
