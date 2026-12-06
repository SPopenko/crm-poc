import { useCallback } from "react";
import { useDataProvider } from "ra-core";

import type { ApplicationSummary } from "../../types";
import { getIndexUpdates } from "./boardColumns";

/**
 * Writes the `index` of every card of the given columns whose stored position
 * differs from its displayed one, so the order survives a reload. Only the
 * `index` changes: a reorder is not a stage move and writes no history.
 */
export const usePersistColumnOrder = (): ((
  columns: ApplicationSummary[][],
) => Promise<void>) => {
  const dataProvider = useDataProvider();
  return useCallback(
    async (columns: ApplicationSummary[][]) => {
      const updates = columns.flatMap((cards) => getIndexUpdates(cards));
      await Promise.all(
        updates.map(({ id, index }) =>
          dataProvider.update("applications", {
            id,
            data: { index },
            previousData: { id },
          }),
        ),
      );
    },
    [dataProvider],
  );
};
