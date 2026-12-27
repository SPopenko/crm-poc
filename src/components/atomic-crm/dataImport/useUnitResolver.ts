import { useCallback, useRef } from "react";
import { useDataProvider, useGetIdentity } from "ra-core";

import type { Unit } from "../types";
import { fetchRecordsWithCache } from "./fetchRecordsWithCache";

/**
 * Resolves units by name, creating the missing ones. The batches of one import
 * share a cache, so a unit named twice in a CSV is created once; `resetUnits`
 * starts the next import with an empty one.
 */
export function useUnitResolver() {
  const { identity } = useGetIdentity();
  const dataProvider = useDataProvider();

  const cache = useRef(new Map<string, Unit>());

  const getUnits = useCallback(
    (names: string[]) =>
      fetchRecordsWithCache<Unit>(
        "units",
        cache.current,
        names,
        (name) => ({
          name,
          created_at: new Date().toISOString(),
          staff_id: identity?.id,
        }),
        dataProvider,
      ),
    [dataProvider, identity?.id],
  );

  // a new map, not clear(): a stopped import may still be reading the old one
  const resetUnits = useCallback(() => {
    cache.current = new Map();
  }, []);

  return { getUnits, resetUnits };
}
