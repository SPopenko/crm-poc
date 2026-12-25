import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { config } from "@/components/atomic-crm/root/config";

// After a new deploy, the service worker may replace its pre-cache while
// the page still holds old chunk references. A reload picks up the new
// HTML + new SW cache. A sessionStorage guard prevents infinite loops.
// See https://vite.dev/guide/build.html#load-error-handling
window.addEventListener("vite:preloadError", () => {
  const key = "chunk-reload";
  if (!sessionStorage.getItem(key)) {
    sessionStorage.setItem(key, "1");
    window.location.reload();
  }
});

// An applicant gets the public form alone. The demo build has no backend, so its
// form needs the whole app's data provider.
const isPublicForm =
  /^#\/apply(\?|$)/.test(window.location.hash) &&
  Boolean(config.supabaseUrl) &&
  !config.isDemo;
const Root = lazy(() =>
  isPublicForm ? import("./PublicApply.tsx") : import("./App.tsx"),
);

if (isPublicForm) {
  // Nothing else is mounted: leaving the form loads the app
  window.addEventListener("hashchange", () => {
    if (!/^#\/apply(\?|$)/.test(window.location.hash)) window.location.reload();
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Suspense fallback={null}>
      <Root />
    </Suspense>
  </StrictMode>,
);
