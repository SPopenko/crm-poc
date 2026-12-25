import { useCallback } from "react";
import { useDataProvider } from "ra-core";

import type { CrmDataProvider } from "../../providers/types";
import type { ApplicationSummary } from "../../types";
import { getIndexUpdates } from "./boardColumns";

/**
 * Writes the `index` of every card of the given columns whose stored position
 * differs from its displayed one, in one request, so the order survives a
 * reload. Only the `index` changes: a reorder is not a stage move and writes no
 * history.
 */
export const usePersistColumnOrder = (): ((
  columns: ApplicationSummary[][],
) => Promise<void>) => {
  const dataProvider = useDataProvider<CrmDataProvider>();
  return useCallback(
    async (columns: ApplicationSummary[][]) => {
      await dataProvider.reorderApplications(
        columns.flatMap((cards) => getIndexUpdates(cards)),
      );
    },
    [dataProvider],
  );
};
