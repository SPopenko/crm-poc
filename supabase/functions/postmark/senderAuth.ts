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
