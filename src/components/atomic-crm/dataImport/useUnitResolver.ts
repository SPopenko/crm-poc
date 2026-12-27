import { useCallback, useMemo } from "react";
import { useDataProvider, useGetIdentity } from "ra-core";

import type { Unit } from "../types";
import { fetchRecordsWithCache } from "./fetchRecordsWithCache";

/**
 * Resolves units by name, creating the missing ones. Importers that name
 * units in a text column share one cache: a unit named twice in a CSV
 * is created once.
 */
export function useUnitResolver() {
  const { identity } = useGetIdentity();
  const dataProvider = useDataProvider();

  // Cache is dependent of dataProvider, so it's safe to use it as a dependency
  const unitsCache = useMemo(
    () => new Map<string, Unit>(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dataProvider],
  );

  return useCallback(
    (names: string[]) =>
      fetchRecordsWithCache<Unit>(
        "units",
        unitsCache,
        names,
        (name) => ({
          name,
          created_at: new Date().toISOString(),
          staff_id: identity?.id,
        }),
        dataProvider,
      ),
    [unitsCache, dataProvider, identity?.id],
  );
}
