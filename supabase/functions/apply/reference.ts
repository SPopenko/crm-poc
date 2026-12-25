/** No 0/O or 1/I, so it can be read out. 32 letters: no modulo bias. */
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/** What the applicant quotes to a recruiter: random, says nothing about totals */
export const newReference = (): string =>
  "A-" +
  Array.from(
    crypto.getRandomValues(new Uint8Array(8)),
    (byte) => ALPHABET[byte % ALPHABET.length],
  ).join("");
