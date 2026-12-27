import { toWebUrl } from "@/lib/urls";
import { useCallback } from "react";
import { useDataProvider, useGetIdentity } from "ra-core";

import { useConfigurationContext } from "../root/ConfigurationContext";
import { createEachRowDetailed } from "./createEachRow";
import { toConfiguredValue, toText } from "./parseCell";
import type { ProcessImportBatch } from "./types";

/**
 * Creates a unit per CSV row. Unknown columns are ignored, missing ones are
 * left empty — except `name`, which the database requires. A row whose
 * `unit_type` is not one of the Settings is refused on its own.
 */
export function useUnitImport(): ProcessImportBatch {
  const { identity } = useGetIdentity();
  const dataProvider = useDataProvider();
  const { unitTypes } = useConfigurationContext();

  return useCallback(
    async (batch) => {
      const { created, errors } = await createEachRowDetailed(
        // async, so a refused row does not fail the batch
        batch.map(async (row) => {
          const typeText = toText(row.unit_type);
          const unitType = toConfiguredValue(typeText, unitTypes);
          if (typeText && !unitType) {
            throw new Error(`Unknown unit type "${typeText}"`);
          }
          return dataProvider.create("units", {
            data: {
              name: toText(row.name),
              website: toWebUrl(row.website),
              phone_number: toText(row.phone_number),
              address: toText(row.address),
              city: toText(row.city),
              country: toText(row.country),
              description: toText(row.description),
              unit_type: unitType,
              region: toText(row.region),
              notes: toText(row.notes),
              staff_id: identity?.id,
              created_at: new Date().toISOString(),
            },
          });
        }),
      );
      return { created, duplicates: 0, errors };
    },
    [dataProvider, identity?.id, unitTypes],
  );
}
