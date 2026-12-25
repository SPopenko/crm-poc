/** Patterns that mark the beginning of a forwarded block in the email body. */
const FORWARD_SEPARATOR_PATTERNS = [
  // Gmail
  /^-{5,}\s*Forwarded message\s*-{5,}/im,
  // Apple Mail
  /^Begin forwarded message:/im,
  // Outlook / Exchange
  /^-{5,}\s*Original Message\s*-{5,}/im,
  // French clients (Transféré / Message transféré)
  /^-{5,}\s*Message transf[eé]r[eé]\s*-{5,}/im,
  /^-{5,}\s*Transf[eé]r[eé]\s*-{5,}/im,
  // German (Weitergeleitet)
  /^-{5,}\s*Weitergeleitete Nachricht\s*-{5,}/im,
];

export const stripForwardingHeaderBlock = (text: string): string => {
  const lines = text.split("\n");
  let bodyStartIndex = 0;

  // First check that the first line matches a known forwarding separator pattern
  const hasForwardedSeparator = FORWARD_SEPARATOR_PATTERNS.some((pattern) => {
    const match = lines[0].match(pattern);
    return !!match;
  });
  if (!hasForwardedSeparator) {
    // No known forwarding pattern detected, return the original text
    return text.trim();
  }

  // Walk through the header-like lines at the top of the block
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    // Blank line signals end of the forwarded header block
    if (line.trim() === "") {
      bodyStartIndex = i + 1;
      break;
    }
    i++;
  }

  // No blank line found after the header → no body to extract
  if (bodyStartIndex === 0) {
    return "";
  }

  return lines.slice(bodyStartIndex).join("\n").trim();
};

export const stripSubjectForwardingPrefix = (subject: string): string => {
  const result = subject
    .replace(/^(Fwd|FW|FWD|Tr|SV|VS|WG|WG:)\s*[:-]\s*/i, "")
    .trim();

  if (result.length === 0) {
    console.warn(
      `Stripping forwarding prefix from subject "${subject}" resulted in empty string, returning original subject`,
    );
    return subject;
  }

  return result;
};

export const stripMailSignature = (text: string): string => {
  const signatureSeparatorIndex = text.indexOf("\n-- \n");
  if (signatureSeparatorIndex !== -1) {
    return text.substring(0, signatureSeparatorIndex).trim();
  }
  return text.trim();
};

export const getForwardedMailContent = (body: string): string => {
  const strippedBody = stripForwardingHeaderBlock(stripMailSignature(body));

  if (strippedBody.length === 0) {
    console.warn(
      "Stripping mail signature and forwarded header block resulted in empty note content, returning original body",
    );
    return body.trim();
  }
  return strippedBody;
};

// The "From" line of a quoted header block, in the clients' languages
const FROM_LINE = /^[>\s*]{0,10}(?:From|De|Von|Від|От)\s{0,3}:/i;
const ADDRESS = /[\w.+%-]{1,64}@[\w.-]{1,255}\.[a-zA-Z]{2,24}/g;
const MAX_LINE_LENGTH = 500;

export type ForwardedSender = { email: string; line: string };

/**
 * The original sender of a forwarded email, read only from the From line of the
 * first quoted header block. Returns null when that line is missing, or names
 * more than one address (e.g. another address typed into the display name).
 */
export const getForwardedSender = (body: string): ForwardedSender | null => {
  const lines = body.split("\n").map((line) => line.trim());
  const separator = lines.findIndex((line) =>
    FORWARD_SEPARATOR_PATTERNS.some((pattern) => pattern.test(line)),
  );
  const line = lines
    .slice(separator + 1)
    .find((candidate) => FROM_LINE.test(candidate));
  if (!line || line.length > MAX_LINE_LENGTH) return null;

  const addresses = new Set(
    (line.match(ADDRESS) ?? []).map((email) => email.toLowerCase()),
  );
  if (addresses.size !== 1) return null;
  return { email: [...addresses][0], line: line.replace(/^[>\s]+/, "") };
};
