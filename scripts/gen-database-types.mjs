// Writes the database types from the local stack. Run it after a migration:
// npm run gen:types
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const OUTPUT = "src/components/atomic-crm/providers/supabase/database.types.ts";

const types = execFileSync(
  "npx",
  ["supabase", "gen", "types", "typescript", "--local", "--schema", "public"],
  { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 },
);
writeFileSync(OUTPUT, types);
execFileSync("npx", ["prettier", "--write", OUTPUT], { stdio: "ignore" });
