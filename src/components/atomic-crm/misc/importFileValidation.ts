import {
  isUnit,
  isCandidate,
  isNote,
  isStaffMember,
  isTask,
} from "./importRecordGuards";

const SECTIONS = [
  ["staff", isStaffMember],
  ["units", isUnit],
  ["candidates", isCandidate],
  ["notes", isNote],
  ["tasks", isTask],
] as const;

const MAX_ERRORS_SHOWN = 5;

/**
 * Checks the whole JSON import file before anything is written: it must be
 * valid JSON, an object whose known sections are arrays of valid records
 * (vacancies and pipelines are ignored). Returns the problems found.
 */
export const validateImportFile = (text: string): string[] => {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return ["The file is not valid JSON."];
  }
  if (data == null || typeof data !== "object" || Array.isArray(data)) {
    return ["The file must contain a JSON object with the data sections."];
  }
  const root = data as Record<string, unknown>;
  const errors: string[] = [];
  let recordCount = 0;
  for (const [section, isValid] of SECTIONS) {
    const records = root[section];
    if (records === undefined) continue;
    if (!Array.isArray(records)) {
      errors.push(`"${section}" must be a list.`);
      continue;
    }
    recordCount += records.length;
    records.forEach((record, index) => {
      if (!isValid(record)) {
        errors.push(`${section}[${index}] is not a valid record.`);
      }
    });
  }
  if (errors.length === 0 && recordCount === 0) {
    errors.push("The file has no users, units, candidates, notes or tasks.");
  }
  return errors.length > MAX_ERRORS_SHOWN
    ? [
        ...errors.slice(0, MAX_ERRORS_SHOWN),
        `...and ${errors.length - MAX_ERRORS_SHOWN} more problems.`,
      ]
    : errors;
};
