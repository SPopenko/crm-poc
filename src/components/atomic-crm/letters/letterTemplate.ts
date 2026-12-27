import { toLocalIsoDate } from "../candidates/candidateProfile";
import type {
  Application,
  Unit,
  Candidate,
  Interview,
  Vacancy,
  RecommendationLetter,
} from "../types";

/** The one template for every unit (Settings > Recommendation letter) */
export interface LetterTemplate {
  /** Tokens: [year] and [sequence] (zero-padded, counted per year) */
  numberFormat: string;
  /** Printed under the letter; empty falls back to the vacancy decision maker */
  signer?: string;
  /** Text with [field] placeholders, see LETTER_FIELDS */
  body: string;
}

export interface LetterField {
  key: string;
  label: string;
  /** Issuing is blocked when a required field is used and the record lacks it */
  required: boolean;
  /** Value shown in the Settings preview */
  sample: string;
}

export const LETTER_FIELDS: LetterField[] = [
  {
    key: "candidate.full_name",
    label: "Full name",
    required: true,
    sample: "Denys Moroz",
  },
  {
    key: "candidate.date_of_birth",
    label: "Date of birth",
    required: true,
    sample: "April 2, 1996",
  },
  {
    key: "candidate.citizenship",
    label: "Citizenship",
    required: false,
    sample: "Ukraine",
  },
  {
    key: "candidate.id_document",
    label: "ID document",
    required: true,
    sample: "passport FE 482913",
  },
  {
    key: "vacancy.title",
    label: "Vacancy",
    required: false,
    sample: "Systems technician",
  },
  {
    key: "vacancy.position_code",
    label: "Position code",
    required: false,
    sample: "100100",
  },
  { key: "unit.name", label: "Unit", required: false, sample: "Unit 101" },
  {
    key: "application.date",
    label: "Applied on",
    required: false,
    sample: "December 2, 2026",
  },
  {
    key: "interview.date",
    label: "Interview date",
    required: false,
    sample: "December 16, 2026",
  },
  {
    key: "decision.date",
    label: "Decision date",
    required: false,
    sample: "December 18, 2026",
  },
  {
    key: "decision.comment",
    label: "Decision comment",
    required: false,
    sample: "Strong basics; ready for unit training from January.",
  },
  {
    key: "recruiter.name",
    label: "Recruiter",
    required: false,
    sample: "Iryna Bondar",
  },
];

/** The catalog key of a field's name */
export const letterFieldKey = (key: string) =>
  `crm.letter_fields.${key.replace(".", "_")}`;

/** The catalog key of the value a field has in the Settings preview */
export const letterSampleKey = (key: string) =>
  `crm.letter_samples.${key.replace(".", "_")}`;

export const DEFAULT_LETTER_TEMPLATE: LetterTemplate = {
  numberFormat: "RL-[year]-[sequence]",
  signer: "",
  body: "[unit.name] рекомендує [candidate.full_name], дата народження [candidate.date_of_birth], громадянство: [candidate.citizenship], [candidate.id_document], на посаду «[vacancy.title]» (код посади [vacancy.position_code]).\n\nКандидат подав заявку [application.date], пройшов попередній відбір, перевірку документів і тести{ та співбесіду, що відбулася [interview.date]}. Підрозділ ухвалив рішення рекомендувати кандидата [decision.date].\n\n[decision.comment]",
};

export type LetterValues = Record<string, string>;

const token = (key: string) => `[${key}]`;

/**
 * Replaces every known [field] with its value; unknown tokens stay as typed.
 * A {optional clause} is dropped when a field inside it has no value, and a
 * period doubled by a date that already ends with one ("р.") is collapsed.
 */
export const renderLetterBody = (
  body: string,
  values: LetterValues,
): string => {
  const withClauses = body.replace(/\{([^{}]*)\}/g, (_match, clause: string) =>
    LETTER_FIELDS.some(
      (field) =>
        clause.includes(token(field.key)) && !(values[field.key] ?? "").trim(),
    )
      ? ""
      : clause,
  );
  // One pass, so a field token typed into a value is printed as typed
  return withClauses
    .replace(/\[([a-z_.]+)\]/g, (match, key: string) =>
      LETTER_FIELDS.some((field) => field.key === key)
        ? (values[key] ?? "")
        : match,
    )
    .replace(/\.\.(?!\.)/g, ".")
    .trim();
};

/** Labels of the required fields the body uses and the record leaves empty */
export const findMissingRequiredFields = (
  body: string,
  values: LetterValues,
): LetterField[] =>
  LETTER_FIELDS.filter(
    (field) =>
      field.required &&
      body.includes(token(field.key)) &&
      !(values[field.key] ?? "").trim(),
  );

export const sampleLetterValues = (
  translate?: (key: string, options: { _: string }) => string,
): LetterValues =>
  Object.fromEntries(
    LETTER_FIELDS.map((field) => [
      field.key,
      translate?.(letterSampleKey(field.key), { _: field.sample }) ??
        field.sample,
    ]),
  );

/** "RL-[year]-[sequence]" with the next sequence of the year */
export const formatLetterNumber = (
  format: string,
  year: number,
  sequence: number,
): string =>
  format
    .split("[year]")
    .join(String(year))
    .split("[sequence]")
    .join(String(sequence).padStart(4, "0"));

const MAX_SEQUENCE = 999_999_999;

/**
 * One more than the highest sequence the year has used. Read from the numbers
 * themselves (deleted ones included, so none repeats). When a typed number has
 * used up the top of the range, the first free one is taken instead.
 */
export const nextLetterSequence = (
  numbers: string[],
  format: string,
  year: number,
): number => {
  const pattern = new RegExp(
    `^${format
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      .split("\\[year\\]")
      .join(String(year))
      .split("\\[sequence\\]")
      .join("(\\d+)")}$`,
  );
  const next =
    numbers.reduce((max, number) => {
      const sequence = Number(pattern.exec(number)?.[1] ?? 0);
      // a number typed far out of range does not move the sequence
      return sequence <= MAX_SEQUENCE ? Math.max(max, sequence) : max;
    }, 0) + 1;
  if (next <= MAX_SEQUENCE) return next;
  const used = new Set(numbers);
  let free = 1;
  while (used.has(formatLetterNumber(format, year, free))) free++;
  return free;
};

/**
 * The number to offer. A format without [sequence] gives its own text while it
 * is free; once used (or deleted) it continues as "<format>-[sequence]". Same
 * rule as public.next_letter_number.
 */
export const nextFreeLetterNumber = (
  numbers: string[],
  format: string,
  year: number,
): string => {
  let numbered = format;
  if (!format.includes("[sequence]")) {
    const plain = formatLetterNumber(format, year, 0);
    if (!numbers.includes(plain)) return plain;
    numbered = `${format}-[sequence]`;
  }
  return formatLetterNumber(
    numbered,
    year,
    nextLetterSequence(numbers, numbered, year),
  );
};

/** "UA" becomes the country name; free text is kept as typed */
const countryName = (code: string, locale: string) =>
  /^[A-Z]{2}$/.test(code)
    ? (new Intl.DisplayNames([locale, "en"], { type: "region" }).of(code) ??
      code)
    : code;

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The long form of a date. A date-only value is a calendar date and is printed
 * as stored; a timestamp is printed in the user's time zone.
 */
export const formatLetterDate = (
  value: string | null | undefined,
  locale: string,
): string =>
  value
    ? new Date(value).toLocaleDateString(locale, {
        dateStyle: "long",
        // a date-only value parses as midnight UTC
        timeZone: DATE_ONLY.test(value) ? "UTC" : undefined,
      })
    : "";

/** The year of a date-only decision date, the one its number is counted in */
export const letterYear = (decisionDate: string): number =>
  Number(decisionDate.slice(0, 4));

/** An interview up to the decision date still waits for its result */
export const hasInterviewWithoutResult = (
  interviews: Pick<Interview, "scheduled_at" | "status">[],
  decisionDate: string,
) =>
  interviews.some(
    (interview) =>
      interview.status === "scheduled" &&
      toLocalIsoDate(new Date(interview.scheduled_at)) <= decisionDate,
  );

/** The values of every letter field for one application */
export const buildLetterValues = ({
  candidate,
  vacancy,
  unit,
  application,
  interviews,
  decisionDate,
  comment,
  recruiterName,
  documentTypeLabel,
  locale = "en",
}: {
  candidate: Pick<
    Candidate,
    | "first_name"
    | "last_name"
    | "date_of_birth"
    | "citizenship"
    | "document_type"
    | "document_number"
  >;
  vacancy: Pick<Vacancy, "title" | "position_code">;
  unit?: Pick<Unit, "name"> | null;
  application: Pick<Application, "created_at">;
  interviews: Pick<Interview, "scheduled_at" | "status">[];
  decisionDate: string;
  comment: string;
  recruiterName: string;
  /** The translated document type; the stored value when absent */
  documentTypeLabel?: string;
  locale?: string;
}): LetterValues => {
  // The letter words the interview as held, so only a completed one is named
  const lastInterview = [...interviews]
    .filter(
      (interview) =>
        interview.status === "completed" &&
        toLocalIsoDate(new Date(interview.scheduled_at)) <= decisionDate,
    )
    .sort(
      (a, b) =>
        new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime(),
    )[0];
  // a type without a number identifies nobody: the field stays empty
  const documentNumber = candidate.document_number?.trim();
  const document = documentNumber
    ? [documentTypeLabel ?? candidate.document_type, documentNumber]
        .filter(Boolean)
        .join(" ")
    : "";
  return {
    "candidate.full_name": [candidate.first_name, candidate.last_name]
      .filter(Boolean)
      .join(" "),
    "candidate.date_of_birth": formatLetterDate(
      candidate.date_of_birth,
      locale,
    ),
    "candidate.citizenship": countryName(candidate.citizenship ?? "", locale),
    "candidate.id_document": document,
    "vacancy.title": vacancy.title,
    "vacancy.position_code": vacancy.position_code ?? "",
    "unit.name": unit?.name ?? "",
    "application.date": formatLetterDate(application.created_at, locale),
    "interview.date": formatLetterDate(lastInterview?.scheduled_at, locale),
    "decision.date": formatLetterDate(decisionDate, locale),
    "decision.comment": comment.trim(),
    "recruiter.name": recruiterName,
  };
};

/** What the stored letter needs besides the filled body */
export type NewLetterInput = Omit<
  RecommendationLetter,
  "id" | "created_at" | "issued_at"
>;
