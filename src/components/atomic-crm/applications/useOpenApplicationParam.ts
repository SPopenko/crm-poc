import { useCallback } from "react";
import type { Identifier } from "ra-core";
import { useSearchParams } from "react-router";

export const APPLICATION_PARAM = "application";

/**
 * The application whose panel is open on the vacancy page, kept in the URL
 * (`?application=id`) so the panel can be linked to and browser back closes it.
 * Opening and closing both push a history entry.
 */
export const useOpenApplicationParam = (): [
  Identifier | null,
  (applicationId: Identifier | null) => void,
] => {
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get(APPLICATION_PARAM);
  const openApplicationId: Identifier | null =
    raw == null || raw === "" ? null : /^\d+$/.test(raw) ? Number(raw) : raw;

  const setOpenApplicationId = useCallback(
    (applicationId: Identifier | null) =>
      setSearchParams((previous) => {
        const next = new URLSearchParams(previous);
        if (applicationId == null) {
          next.delete(APPLICATION_PARAM);
        } else {
          next.set(APPLICATION_PARAM, String(applicationId));
        }
        return next;
      }),
    [setSearchParams],
  );

  return [openApplicationId, setOpenApplicationId];
};
