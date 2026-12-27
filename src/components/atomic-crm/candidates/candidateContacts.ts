/**
 * How the phones and emails of a candidate map to the CSV columns, shared by
 * the export and the import: one column per type, several values of one type
 * joined in that cell.
 */
import { toText } from "../dataImport/parseCell";
import type { ImportCell } from "../dataImport/types";

export const CONTACT_TYPES = ["Work", "Home", "Other", "Mobile"] as const;

export type ContactType = (typeof CONTACT_TYPES)[number];

// not a comma: one phone number may hold it, as in "555-0100, ext 4"
const SEPARATOR = ";";

/** The values of one type; "Other" also takes a missing or unknown type */
export const joinContactCell = (
  entries: { value?: string; type?: string }[],
  type: ContactType,
): string | undefined =>
  entries
    .filter(({ value }) => value)
    .filter((entry) => {
      const known = CONTACT_TYPES.find((item) => item === entry.type);
      return (known ?? "Other") === type;
    })
    .map(({ value }) => value)
    .join(`${SEPARATOR} `) || undefined;

/** The trimmed, non-empty values of one cell */
export const splitContactCell = (cell: ImportCell): string[] =>
  toText(cell)
    ?.split(SEPARATOR)
    .map((value) => value.trim())
    .filter(Boolean) ?? [];
