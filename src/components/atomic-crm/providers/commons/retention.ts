/** What a retention purge erases, or would erase on a dry run */
export interface PurgeResult {
  /** Candidates whose document number or birth date is erased */
  candidates: number;
  /** Audit log entries holding those values */
  logEntries: number;
  /** Deleted letters whose text is erased from the audit log */
  letters: number;
}

export const isEmptyPurge = (result: PurgeResult) =>
  result.candidates + result.logEntries + result.letters === 0;
