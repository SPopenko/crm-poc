import { useResourceDefinitions } from "ra-core";

import type { CandidateImportSchema } from "../candidates/useCandidateImport";
import { useCandidateImport } from "../candidates/useCandidateImport";
import unitsSampleCsv from "./units_sample.csv?raw";
import candidatesSampleCsv from "../candidates/candidates_export.csv?raw";
import type { ImportableResource } from "./types";
import { useUnitImport } from "./useUnitImport";

/** Every resource a CSV can be imported into, in the order the dialog offers them. */
export const IMPORTABLE_RESOURCES = ["candidates", "units"] as const;

export type ImportableResourceName = (typeof IMPORTABLE_RESOURCES)[number];

/**
 * The importable resources, restricted to those the running Admin registers:
 * the mobile app registers fewer screens, so it must not offer to import
 * records the user would never be able to see.
 */
export function useImportableResources(): ImportableResource[] {
  const candidateImport = useCandidateImport();
  const processUnits = useUnitImport();
  const definitions = useResourceDefinitions();

  const resources: ImportableResource[] = [
    {
      name: "candidates",
      sampleCsv: candidatesSampleCsv,
      textColumns: [
        "phone_work",
        "phone_home",
        "phone_other",
        "phone_mobile",
        "document_number",
        // kept as written, so a refused row can name the value
        "first_seen",
        "last_seen",
        "consent_date",
        // "93" and "true" are names here, not a number or a boolean
        "current_company",
        "unit",
        "unit_name",
        "tags",
        "skills",
      ],
      // The candidate importer predates the shared ImportRow type and declares
      // its own all-string schema; it reads the same parsed cells.
      processBatch: (batch) =>
        candidateImport.processBatch(batch as CandidateImportSchema[]),
      onImportStart: candidateImport.resetCaches,
    },
    {
      name: "units",
      sampleCsv: unitsSampleCsv,
      // These are text columns whose leading zero must survive the parsing:
      // a "0155…" phone number would otherwise lose it.
      // "93" and "true" are text here, and a refused row names its unit type
      textColumns: ["name", "phone_number", "unit_type", "region", "notes"],
      processBatch: processUnits,
    },
  ];

  return resources.filter(({ name }) => name in definitions);
}
