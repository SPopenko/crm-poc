export type MailHeader = { Name?: string; Value?: string };

/**
 * The From address is only a claim. It is accepted when the spam filter found a
 * valid DKIM signature of the author's own domain (DKIM_VALID_AU). Every
 * X-Spam-Tests header must say so: a sender can add a header of their own, but
 * cannot remove the one added on reception.
 */
export const isSenderAuthenticated = (
  headers: MailHeader[] | null | undefined,
): boolean => {
  const results = (Array.isArray(headers) ? headers : []).filter(
    (header) => header?.Name?.toLowerCase() === "x-spam-tests",
  );
  return (
    results.length > 0 &&
    results.every((header) =>
      (header.Value ?? "")
        .split(",")
        .map((test) => test.trim())
        .includes("DKIM_VALID_AU"),
    )
  );
};

/**
 * DKIM_VALID_AU names no address: with two authors it may vouch for either one.
 * So the From header must name the address we act on and no other.
 */
export const isSingleAuthor = (
  from: unknown,
  fromEmail: string,
  headers: MailHeader[] | null | undefined,
): boolean => {
  const extraFrom = (Array.isArray(headers) ? headers : []).some(
    (header) => header?.Name?.toLowerCase() === "from",
  );
  if (typeof from !== "string" || extraFrom) return false;
  const addresses = new Set(
    from
      .split(/[\s<>()[\],;:"']+/)
      .filter((part) => part.includes("@"))
      .map((part) => part.toLowerCase()),
  );
  return addresses.size === 1 && addresses.has(fromEmail.toLowerCase());
};
