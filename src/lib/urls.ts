/** mailto: link that cannot carry extra headers such as bcc or body */
export const buildMailtoHref = (email: string) =>
  `mailto:${encodeURIComponent(email.trim()).replace(/%40/g, "@")}`;

/**
 * For URLs read from an imported file: keeps http(s) and scheme-less values
 * ("acme.com"), drops any other scheme.
 */
export const toWebUrl = (value: unknown): string | undefined => {
  if (typeof value !== "string") return undefined;
  const url = value.trim();
  if (!url) return undefined;
  // browsers ignore whitespace and control characters inside a scheme
  // eslint-disable-next-line no-control-regex
  const compact = url.replace(/[\u0000-\u0020]/g, "");
  // a digit after the colon is a port, not a scheme
  const scheme = /^([a-z][a-z0-9+.-]*):(?!\d)/i.exec(compact)?.[1];
  return !scheme || /^https?$/i.test(scheme) ? url : undefined;
};
