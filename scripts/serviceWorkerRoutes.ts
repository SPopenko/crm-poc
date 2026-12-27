/**
 * Navigations the service worker of the app leaves to the server: the
 * documentation site under doc/. Matched against the path and query string; a
 * "doc" in the query string does not count.
 */
export const NAVIGATE_FALLBACK_DENYLIST: RegExp[] = [/^[^?]*\/doc(?:[/?]|$)/];
