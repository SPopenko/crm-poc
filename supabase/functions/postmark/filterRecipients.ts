/**
 * Who of the To line is a candidate: not the CRM's inbound address, not a
 * colleague, and each address once. An entry without an address is kept, so
 * the webhook still refuses the message instead of dropping it silently.
 *
 * `inboundEmail` and `staffEmails` are expected in lower case.
 */
export const filterRecipients = <T extends { Email?: string }>(
  recipients: T[],
  {
    inboundEmail,
    staffEmails,
  }: { inboundEmail: string; staffEmails: string[] },
): T[] => {
  const excluded = new Set([inboundEmail, ...staffEmails]);
  return recipients.filter((recipient) => {
    const email = (recipient.Email || "").toLowerCase();
    if (!email) return true;
    if (excluded.has(email)) return false;
    excluded.add(email);
    return true;
  });
};
