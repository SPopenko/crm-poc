import { lazy, Suspense, type ComponentType } from "react";

/**
 * Pages most visits never open, each loaded on first use. Their paths live here,
 * so that linking to a page does not load it.
 */
const lazyPage = (load: () => Promise<ComponentType>, path: string) => {
  const Loaded = lazy(async () => ({ default: await load() }));
  const Page = () => (
    <Suspense fallback={null}>
      <Loaded />
    </Suspense>
  );
  return Object.assign(Page, { path });
};

export const ApplyPage = lazyPage(
  () => import("../apply/ApplyPage").then((module) => module.ApplyPage),
  "/apply",
);
export const ImportPage = lazyPage(
  () => import("../misc/ImportPage").then((module) => module.ImportPage),
  "/import",
);
export const SettingsPage = lazyPage(
  () =>
    import("../settings/SettingsPage").then((module) => module.SettingsPage),
  "/settings",
);
export const SettingsPageMobile = lazyPage(
  () =>
    import("../settings/SettingsPageMobile").then(
      (module) => module.SettingsPageMobile,
    ),
  "/settings",
);
