import { toWebUrl } from "@/lib/urls";
import { useCallback } from "react";
import { useDataProvider, useGetIdentity } from "ra-core";

import { useConfigurationContext } from "../root/ConfigurationContext";
import { createEachRow } from "./createEachRow";
import { toConfiguredValue, toText } from "./parseCell";
import type { ProcessImportBatch } from "./types";

/**
 * Creates a unit per CSV row. Unknown columns are ignored, missing ones are
 * left empty — except `name`, which the database requires.
 */
export function useUnitImport(): ProcessImportBatch {
  const { unitSectors } = useConfigurationContext();
  const { identity } = useGetIdentity();
  const dataProvider = useDataProvider();

  return useCallback(
    (batch) =>
      createEachRow(
        batch.map((row) =>
          dataProvider.create("units", {
            data: {
              name: toText(row.name),
              sector: toConfiguredValue(row.sector, unitSectors),
              linkedin_url: toWebUrl(row.linkedin_url),
              website: toWebUrl(row.website),
              phone_number: toText(row.phone_number),
              address: toText(row.address),
              city: toText(row.city),
              country: toText(row.country),
              description: toText(row.description),
              staff_id: identity?.id,
              created_at: new Date().toISOString(),
            },
          }),
        ),
      ),
    [unitSectors, dataProvider, identity?.id],
  );
}
