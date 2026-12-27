/**
 * Forms are filled from the record and what the person types, never from the
 * page address: the `source` parameter that ra-core would read is taken out
 * before the router sees it.
 */
export const withoutPrefill = (hash: string): string => {
  const start = hash.indexOf("?");
  if (start === -1) return hash;
  const params = hash.slice(start + 1).split("&");
  const kept = params.filter(
    (param) => !new URLSearchParams(param).has("source"),
  );
  if (kept.length === params.length) return hash;
  const path = hash.slice(0, start);
  return kept.length ? `${path}?${kept.join("&")}` : path;
};

const clean = () => {
  const hash = withoutPrefill(window.location.hash);
  if (hash === window.location.hash) return;
  window.history.replaceState(
    window.history.state,
    "",
    `${window.location.pathname}${window.location.search}${hash}`,
  );
};

/** Call before the router exists, so that this listener runs before the router's */
export const blockFormPrefill = () => {
  clean();
  window.addEventListener("popstate", clean);
};
