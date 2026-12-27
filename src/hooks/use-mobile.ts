import * as React from "react";

import { MobileLayoutContext } from "./mobile-layout-context";

const MOBILE_BREAKPOINT = 768;
/** A touch screen whose shorter side is below this is a phone, however held */
const PHONE_SHORT_SIDE = 600;

const readIsMobile = () =>
  window.innerWidth < MOBILE_BREAKPOINT ||
  (window.matchMedia("(pointer: coarse)").matches &&
    Math.min(window.screen.width, window.screen.height) < PHONE_SHORT_SIDE);

export function useIsMobile() {
  const chosen = React.useContext(MobileLayoutContext);
  const [isMobile, setIsMobile] = React.useState(readIsMobile);

  React.useEffect(() => {
    if (chosen !== undefined) return;
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const onChange = () => setIsMobile(readIsMobile());
    mql.addEventListener("change", onChange);
    onChange();
    return () => mql.removeEventListener("change", onChange);
  }, [chosen]);

  return chosen ?? isMobile;
}
