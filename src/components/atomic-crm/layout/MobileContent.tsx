import { type ReactNode } from "react";

export const MobileContent = ({ children }: { children: ReactNode }) => (
  <main
    className="max-w-screen-xl mx-auto pt-18 px-4 pb-24 min-h-screen overflow-y-auto"
    id="main-content"
  >
    {children}
  </main>
);

/** A screen shared with the desktop that has no mobile header of its own */
export const MobilePage = ({ children }: { children: ReactNode }) => (
  <main className="px-4 pt-4 pb-24" id="main-content">
    {children}
  </main>
);
