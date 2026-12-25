// @vitest-environment node
import { describe, it, expect } from "vitest";
import { createRlsPostgres, MAX_ROWS, type SqlClient } from "./rlsPostgres";
import { validateReadOnly } from "./validateSql";

const claims = { role: "authenticated" };

function poolWithRows(total: number) {
  let remaining = total;
  const client: SqlClient = {
    query: async (textOrConfig) => {
      if (typeof textOrConfig !== "string") return { rows: [] };
      if (!textOrConfig.startsWith("fetch ")) return { rows: [] };
      const size = Math.min(remaining, Number(textOrConfig.split(" ")[1]));
      remaining -= size;
      return { rows: Array.from({ length: size }, () => ({ id: 1 })) };
    },
    release: () => {},
  };
  return { connect: async () => client, left: () => remaining };
}

describe("result limits (BS-F26)", () => {
  it("stops reading once the row limit is reached", async () => {
    const pool = poolWithRows(5000);

    const rows = await createRlsPostgres(pool, claims).query(
      "select 1",
      undefined,
      { readOnly: true, limitResult: true },
    );

    expect(rows).toHaveLength(MAX_ROWS + 1);
    expect(rows.at(-1)).toHaveProperty("truncated");
    expect(pool.left()).toBeGreaterThan(3000);
  });

  it.each([
    ["a recursive query", "WITH RECURSIVE t AS (SELECT 1) SELECT * FROM t"],
    ["a long chain of concatenations", `SELECT 'a'${" || 'a'".repeat(11)}`],
    ["an oversized statement", `SELECT '${"a".repeat(20_001)}'`],
  ])("refuses %s", (_label, sql) => {
    expect(validateReadOnly(sql)).not.toBeNull();
  });
});
