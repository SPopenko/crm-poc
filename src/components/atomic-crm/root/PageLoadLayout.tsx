import { useEffect, useState, type ReactNode } from "react";

import { MobileLayoutContext } from "@/hooks/mobile-layout-context";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * Chooses the mobile or desktop layout once per page load: switching it later
 * would unmount the whole app and drop what is being typed.
 */
export const PageLoadLayout = ({
  children,
}: {
  children: (isMobile: boolean) => ReactNode;
}) => {
  const current = useIsMobile();
  const [isMobile] = useState(current);

  // for the styles that belong to the mobile layout, see index.css
  useEffect(() => {
    document.documentElement.classList.toggle("mobile-layout", isMobile);
    return () => document.documentElement.classList.remove("mobile-layout");
  }, [isMobile]);

  return (
    <MobileLayoutContext.Provider value={isMobile}>
      {children(isMobile)}
    </MobileLayoutContext.Provider>
  );
};
