import { useListContext } from "ra-core";
import { useEffect } from "react";

import { LOCATION_FILTER } from "./CandidateListFilterValues";

/** The Location filter's key before it read the city too */
const OLD_LOCATION_FILTER = "location@ilike";

/**
 * Saved filters and links may still carry the old key: moves its value to the
 * current one, so that the input and the chip show it and can clear it.
 */
export const useUpgradeLocationFilter = (): void => {
  const { filterValues, displayedFilters, setFilters } = useListContext();
  useEffect(() => {
    const { [OLD_LOCATION_FILTER]: location, ...filters } = filterValues ?? {};
    if (location == null) return;
    setFilters({ [LOCATION_FILTER]: location, ...filters }, displayedFilters);
  });
};
