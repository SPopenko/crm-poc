import type { Identifier } from "ra-core";

import { toBoolean, toText } from "../../dataImport/parseCell";
import type { ImportRow } from "../../dataImport/types";
import type { VacancyStatus } from "../../types";

/** Exact header names of the import file, as in the sample CSV */
export const VACANCY_IMPORT_COLUMNS = [
  "title",
  "unit",
  "position_code",
  "skills",
  "description",
  "recruiter_email",
  "public",
  "status",
] as const;

export interface ImportLookups {
  units: { id: Identifier; name: string }[];
  recruiters: { id: Identifier; email: string }[];
  /** Vacancies that exist already, to skip a row imported before */
  existing: { unit_id: Identifier; title: string }[];
  /** Only an administrator gives a vacancy to another recruiter (D8) */
  signedIn: { id: Identifier; administrator: boolean } | null;
}

export interface VacancyImportRecord {
  title: string;
  unit_id: Identifier;
  status: VacancyStatus;
  position_code?: string;
  skills: string[];
  description?: string;
  staff_id: Identifier | null;
  is_public: boolean;
}

export type RejectionCode =
  | "title_required"
  | "unit_required"
  | "unit_not_found"
  | "status_invalid"
  | "recruiter_not_found"
  | "recruiter_not_allowed"
  | "public_invalid"
  | "duplicate"
  | "save_failed";

export interface RejectedRow {
  /** Line number in the file, the header being line 1 */
  row: number;
  title: string;
  code: RejectionCode;
  /** The offending cell, shown in the reason */
  value?: string;
}

export interface ParsedVacancyRows {
  valid: { row: number; record: VacancyImportRecord }[];
  rejected: RejectedRow[];
}

const STATUSES: VacancyStatus[] = ["active", "filled", "cancelled"];

const normalize = (text: string) => text.trim().toLocaleLowerCase();

const splitSkills = (cell: string | undefined) =>
  (cell ?? "")
    .split(/[;,]/)
    .map((skill) => skill.trim())
    .filter(Boolean);

/**
 * Validates the parsed rows (trimmed values, unit matched by name, status among
 * Active/Filled/Cancelled, empty meaning Active) and splits them into the rows
 * to create and the rejected ones with the reason for each.
 */
export const parseVacancyRows = (
  rows: ImportRow[],
  lookups: ImportLookups,
): ParsedVacancyRows => {
  const unitsByName = new Map(
    lookups.units.map((unit) => [normalize(unit.name), unit.id]),
  );
  const recruitersByEmail = new Map(
    lookups.recruiters.map((recruiter) => [
      normalize(recruiter.email),
      recruiter.id,
    ]),
  );
  const seen = new Set(
    lookups.existing.map((vacancy) => key(vacancy.unit_id, vacancy.title)),
  );
  const result: ParsedVacancyRows = { valid: [], rejected: [] };

  rows.forEach((raw, index) => {
    const row = index + 2;
    const title = toText(raw.title);
    const reject = (code: RejectionCode, value?: string) =>
      result.rejected.push({ row, title: title ?? "", code, value });

    if (!title) return reject("title_required");
    const unitName = toText(raw.unit);
    if (!unitName) return reject("unit_required");
    const unitId = unitsByName.get(normalize(unitName));
    if (unitId === undefined) return reject("unit_not_found", unitName);

    const statusText = toText(raw.status);
    const status = statusText
      ? STATUSES.find((value) => value === normalize(statusText))
      : "active";
    if (!status) return reject("status_invalid", statusText);

    let staffId: Identifier | null = null;
    const email = toText(raw.recruiter_email);
    if (email) {
      const found = recruitersByEmail.get(normalize(email));
      if (found === undefined) return reject("recruiter_not_found", email);
      const isSelf =
        lookups.signedIn != null &&
        String(lookups.signedIn.id) === String(found);
      if (lookups.signedIn && !lookups.signedIn.administrator && !isSelf) {
        return reject("recruiter_not_allowed", email);
      }
      staffId = found;
    }

    const publicText = toText(raw.public);
    const isPublic = toBoolean(raw.public);
    if (publicText && isPublic === undefined) {
      return reject("public_invalid", publicText);
    }

    const rowKey = key(unitId, title);
    if (seen.has(rowKey)) return reject("duplicate");
    seen.add(rowKey);

    result.valid.push({
      row,
      record: {
        title,
        unit_id: unitId,
        status,
        position_code: toText(raw.position_code),
        skills: splitSkills(toText(raw.skills)),
        description: toText(raw.description),
        staff_id: staffId,
        is_public: isPublic ?? true,
      },
    });
  });
  return result;
};

const key = (unitId: Identifier, title: string) =>
  `${String(unitId)}|${normalize(title)}`;
