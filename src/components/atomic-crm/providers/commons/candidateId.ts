/**
 * Permanent candidate IDs (story #49).
 *
 * - Ukrainian citizens: `UA-######-c`, c is a Luhn check digit of the six digits (more
 *   once the sequence outgrows them).
 * - Any other citizenship: `FN-######-L`, L is a check letter: the six digits
 *   weighted 1..6 left to right, summed, modulo 23, mapped onto a 23-letter
 *   alphabet (no I, O or Q).
 *
 * Both formats come from separate sequences. The same algorithm lives in
 * `candidate_check_char` / `issue_candidate_code` (supabase/schemas/02_functions.sql);
 * keep them in step. An ID is issued once and never changes, even when the
 * citizenship is edited later; a merged-away ID stays as an alias.
 */

export type CandidateIdPrefix = "UA" | "FN";

const FN_LETTERS = "ABCDEFGHJKLMNPRSTUVWXYZ";
const SERIAL_LENGTH = 6;
const UKRAINIAN_CITIZENSHIPS = ["", "UA", "UKR", "UKRAINE", "UKRAINIAN"];

const toDigits = (serial: number): string =>
  // six digits at least; a longer serial is kept whole, never cut
  String(serial).padStart(SERIAL_LENGTH, "0");

/** Missing citizenship counts as Ukrainian, like the database function */
export const getCandidateIdPrefix = (
  citizenship?: string | null,
): CandidateIdPrefix =>
  UKRAINIAN_CITIZENSHIPS.includes((citizenship ?? "").trim().toUpperCase())
    ? "UA"
    : "FN";

export const getCandidateCheckChar = (
  prefix: CandidateIdPrefix,
  serial: number,
): string => {
  const digits = toDigits(serial);
  if (prefix === "UA") {
    let total = 0;
    for (let position = 1; position <= digits.length; position++) {
      let digit = Number(digits[digits.length - position]);
      if (position % 2 === 1) {
        digit *= 2;
        if (digit > 9) digit -= 9;
      }
      total += digit;
    }
    return String((10 - (total % 10)) % 10);
  }
  const total = [...digits].reduce(
    (sum, digit, index) => sum + Number(digit) * (index + 1),
    0,
  );
  return FN_LETTERS[total % FN_LETTERS.length];
};

export const formatCandidateId = (
  prefix: CandidateIdPrefix,
  serial: number,
): string =>
  `${prefix}-${toDigits(serial)}-${getCandidateCheckChar(prefix, serial)}`;

const CANDIDATE_ID_PATTERN = /^(UA|FN)-(\d{6,})-([0-9A-Z])$/;

/** True when the ID has a known shape and its check character matches */
export const isValidCandidateId = (code: string): boolean => {
  const match = CANDIDATE_ID_PATTERN.exec(code.trim().toUpperCase());
  if (!match) return false;
  const [, prefix, digits, check] = match;
  return (
    getCandidateCheckChar(prefix as CandidateIdPrefix, Number(digits)) === check
  );
};

/** The serial of an ID, or 0 when the code is not a candidate ID */
const getSerial = (code: string | null | undefined, prefix: string): number => {
  const match = CANDIDATE_ID_PATTERN.exec(code ?? "");
  return match && match[1] === prefix ? Number(match[2]) : 0;
};

/**
 * The next ID of a prefix, one above the highest serial among the given codes
 * (current IDs and merged aliases), so nothing is ever reused.
 */
export const issueNextCandidateId = (
  citizenship: string | null | undefined,
  existingCodes: Array<string | null | undefined>,
): string => {
  const prefix = getCandidateIdPrefix(citizenship);
  const highest = existingCodes.reduce<number>(
    (max, code) => Math.max(max, getSerial(code, prefix)),
    0,
  );
  return formatCandidateId(prefix, highest + 1);
};
