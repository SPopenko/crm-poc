import type { BatchResult } from "../misc/usePapaParse";
import type { ImportableResourceName } from "./useImportableResources";

/**
 * A single parsed CSV cell. Papa Parse runs with `dynamicTyping`, so numeric and
 * boolean cells are already converted, an empty cell is null, and everything
 * else is a string.
 */
export type ImportCell = string | number | boolean | null | undefined;

/** One parsed CSV row, keyed by column header. */
export type ImportRow = Record<string, ImportCell>;

/**
 * Creates the records of one batch of parsed CSV rows, and returns how many of
 * them were created: the rows the database refused are the batch's errors.
 * Candidates also report how many rows were flagged as possible duplicates.
 */
export type ProcessImportBatch = (batch: ImportRow[]) => Promise<BatchResult>;

/** A resource the import dialog can import a CSV file into. */
export type ImportableResource = {
  /** Resource name, as registered in the Admin (e.g. "units") */
  name: ImportableResourceName;
  /** CSV content offered as a downloadable template for this resource */
  sampleCsv: string;
  /**
   * Columns Papa Parse must leave as text, because a leading zero carries
   * meaning there: a `0155` phone number would otherwise be stored as `155`.
   */
  textColumns?: string[];
  processBatch: ProcessImportBatch;
  /** Drops what `processBatch` remembers from the previous import */
  onImportStart?: () => void;
};
