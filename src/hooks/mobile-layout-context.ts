import { createContext } from "react";

/**
 * The layout chosen when the page loaded. Undefined outside the app, where
 * useIsMobile follows the window.
 */
export const MobileLayoutContext = createContext<boolean | undefined>(
  undefined,
);
