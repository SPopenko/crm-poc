import jsonExport from "jsonexport/dist";
import { downloadCSV, type Exporter } from "ra-core";

/** A spreadsheet reads a cell that starts with one of these as a formula */
const FORMULA_START = /^[=+\-@\t\r\n]/;

// A spreadsheet may also split a value at these (";" is the list separator of
// many languages), and read what follows as a new cell
const INNER_FORMULA = /([;\t\r\n])(?=['\s"]*[=+\-@])/g;
const ESCAPED_INNER_FORMULA = /([;\t\r\n])'(?=['\s"]*[=+\-@])/g;

/** Makes a spreadsheet show a text cell as text */
export const escapeCsvCell = (value: string) => {
  const escaped = value.replace(INNER_FORMULA, "$1'");
  return FORMULA_START.test(value) ? `'${escaped}` : escaped;
};

/** Reverses escapeCsvCell, so an exported file imports unchanged */
export const unescapeCsvCell = (value: string) => {
  const rest =
    value.startsWith("'") && FORMULA_START.test(value.slice(1))
      ? value.slice(1)
      : value;
  return rest.replace(ESCAPED_INNER_FORMULA, "$1");
};

/** Escapes every text value, however deeply nested; other values are kept */
export const escapeCsvRecord = (value: unknown): unknown => {
  if (typeof value === "string") return escapeCsvCell(value);
  if (Array.isArray(value)) return value.map(escapeCsvRecord);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, escapeCsvRecord(item)]),
    );
  }
  return value;
};

/** The only way rows should become a CSV download */
export const downloadSafeCsv = (rows: object[], filename: string) =>
  jsonExport(
    rows.map(escapeCsvRecord) as object[],
    {},
    // the byte order mark makes spreadsheets read the file as UTF-8
    (_err: unknown, csv: string) => downloadCSV(`\uFEFF${csv}`, filename),
  );

/** Replaces ra-core's defaultExporter, which writes cells as they are */
export const safeExporter: Exporter = (data, _, __, resource = "export") =>
  downloadSafeCsv(data, resource);
