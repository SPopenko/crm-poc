// Fails when supabase/schemas and supabase/migrations describe different
// databases. Needs the local stack; it resets the local database twice.
// Run: npm run check:schema-drift
import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const supabaseDir = path.join(root, "supabase");
const config = readFileSync(path.join(supabaseDir, "config.toml"), "utf8");
const port = /^\[db\][^[]*?^port\s*=\s*(\d+)/ms.exec(config)[1];
// Always the local stack: this script wipes the database it works on.
const dbUrl = `postgresql://postgres:postgres@127.0.0.1:${port}/postgres`;

const reset = (workdir) =>
  execFileSync(
    "npx",
    ["supabase", "db", "reset", "--local", "--no-seed", "--workdir", workdir],
    { cwd: root, stdio: ["ignore", 2, 2] },
  );

const fingerprint = () =>
  execFileSync(
    "psql",
    [
      dbUrl,
      "-XAt0",
      "-v",
      "ON_ERROR_STOP=1",
      "-f",
      path.join(root, "scripts/schema-fingerprint.sql"),
    ],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  )
    .split("\0")
    .map((entry) => entry.trim())
    .filter(Boolean);

/** A copy of the project whose migrations are the schema files, in order */
const declarativeProject = () => {
  const workdir = mkdtempSync(path.join(tmpdir(), "schema-drift-"));
  const target = path.join(workdir, "supabase");
  cpSync(supabaseDir, target, {
    recursive: true,
    filter: (source) =>
      !["migrations", ".temp", ".branches"].includes(path.basename(source)),
  });
  mkdirSync(path.join(target, "migrations"));
  readdirSync(path.join(supabaseDir, "schemas"))
    .filter((file) => file.endsWith(".sql"))
    .sort()
    .forEach((file, index) =>
      cpSync(
        path.join(supabaseDir, "schemas", file),
        path.join(target, "migrations", `${20000101000000 + index}_${file}`),
      ),
    );
  return workdir;
};

reset(root);
const fromMigrations = fingerprint();
const workdir = declarativeProject();
let fromSchemas;
try {
  reset(workdir);
  fromSchemas = fingerprint();
} finally {
  rmSync(workdir, { recursive: true, force: true });
  reset(root);
}

const missing = (lines, other) => {
  const known = new Set(other);
  return lines.filter((line) => !known.has(line));
};
const onlyInMigrations = missing(fromMigrations, fromSchemas);
const onlyInSchemas = missing(fromSchemas, fromMigrations);

if (onlyInMigrations.length || onlyInSchemas.length) {
  console.error("The schema files and the migrations differ.");
  for (const line of onlyInMigrations) console.error(`migrations: ${line}`);
  for (const line of onlyInSchemas) console.error(`schemas:    ${line}`);
  process.exit(1);
}
// eslint-disable-next-line no-console
console.log(`No schema drift (${fromMigrations.length} objects compared).`);
