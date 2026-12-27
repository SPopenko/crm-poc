import { commands } from "vitest/browser";

import {
  buildLetterValues,
  DEFAULT_LETTER_TEMPLATE,
  findMissingRequiredFields,
  formatLetterNumber,
  hasInterviewWithoutResult,
  nextFreeLetterNumber,
  nextLetterSequence,
  renderLetterBody,
  sampleLetterValues,
} from "./letterTemplate";

describe("letterTemplate", () => {
  it("prints a field token typed into a value as typed", () => {
    expect(
      renderLetterBody("[candidate.full_name]", {
        "candidate.full_name": "Ana [decision.comment]",
        "decision.comment": "internal",
      }),
    ).toBe("Ana [decision.comment]");
  });

  it("fills every known placeholder of the default body", () => {
    const text = renderLetterBody(
      DEFAULT_LETTER_TEMPLATE.body,
      sampleLetterValues(),
    );

    expect(text).toContain("Denys Moroz");
    expect(text).not.toMatch(/\[(candidate|vacancy|unit|decision)\./);
  });

  it("drops the interview clause when there is no interview", () => {
    const values = { ...sampleLetterValues(), "interview.date": "" };

    const text = renderLetterBody(DEFAULT_LETTER_TEMPLATE.body, values);

    expect(text).not.toContain("співбесід");
    expect(text).toContain("тести. Підрозділ");
  });

  it("collapses a period doubled by a date that ends with one", () => {
    const text = renderLetterBody("Decided on [decision.date].", {
      "decision.date": "20 грудня 2026 р.",
    });

    expect(text).toBe("Decided on 20 грудня 2026 р.");
  });

  it("reports required fields the record leaves empty", () => {
    const values = { ...sampleLetterValues(), "candidate.id_document": " " };

    expect(
      findMissingRequiredFields("Doc: [candidate.id_document]", values).map(
        (field) => field.label,
      ),
    ).toEqual(["ID document"]);
    expect(findMissingRequiredFields("No fields here", values)).toEqual([]);
  });

  it("formats the number with the year and a padded sequence", () => {
    expect(formatLetterNumber("RL-[year]-[sequence]", 2026, 7)).toBe(
      "RL-2026-0007",
    );
  });

  it("follows the highest number of the year, even after a deletion", () => {
    const format = "RL-[year]-[sequence]";
    // 0002 was deleted: counting letters would hand out 0003 again
    const issued = ["RL-2026-0003", "RL-2026-0001", "RL-2025-0009", "manual-7"];

    expect(nextLetterSequence(issued, format, 2026)).toBe(4);
    expect(nextLetterSequence(issued, format, 2027)).toBe(1);
  });

  it("prints the country name and the translated document type", () => {
    const values = buildLetterValues({
      candidate: {
        citizenship: "UA",
        document_type: "ua_id",
        document_number: "123",
      },
      vacancy: { title: "Planner" },
      application: {},
      interviews: [],
      decisionDate: "2026-12-24",
      comment: "",
      recruiterName: "",
      documentTypeLabel: "Passport or ID card",
      locale: "en",
    } as unknown as Parameters<typeof buildLetterValues>[0]);

    expect(values["candidate.citizenship"]).toBe("Ukraine");
    expect(values["candidate.id_document"]).toBe("Passport or ID card 123");
  });

  it("uses the latest completed interview and joins the document", () => {
    const values = buildLetterValues({
      candidate: {
        first_name: "Ann",
        last_name: "Lee",
        date_of_birth: "1990-01-02",
        citizenship: "Ukraine",
        document_type: "passport",
        document_number: "AB 1",
      },
      vacancy: { title: "Technician", position_code: "7" },
      unit: { name: "Unit A" },
      application: { created_at: "2026-12-01T00:00:00Z" },
      interviews: [
        { scheduled_at: "2026-12-05T10:00:00Z", status: "completed" },
        { scheduled_at: "2026-12-09T10:00:00Z", status: "cancelled" },
        // not held yet on the decision date
        { scheduled_at: "2026-12-20T10:00:00Z", status: "scheduled" },
      ],
      decisionDate: "2026-12-10",
      comment: " ok ",
      recruiterName: "Sam",
    } as Parameters<typeof buildLetterValues>[0]);

    expect(values["candidate.id_document"]).toBe("passport AB 1");
    expect(values["interview.date"]).toContain("5");
    expect(values["decision.comment"]).toBe("ok");
  });
});

const lettersFor = (
  overrides: Partial<Parameters<typeof buildLetterValues>[0]>,
) =>
  buildLetterValues({
    candidate: {
      first_name: "Ann",
      last_name: "Lee",
      date_of_birth: "1996-04-02",
      document_type: "passport",
      document_number: "AB 1",
    },
    vacancy: { title: "Technician" },
    application: { created_at: "2031-01-10T02:00:00Z" },
    interviews: [],
    decisionDate: "2031-03-04",
    comment: "",
    recruiterName: "Sam",
    ...overrides,
  } as Parameters<typeof buildLetterValues>[0]);

describe("interviews the letter names", () => {
  const interviews = [
    { scheduled_at: "2026-12-05T10:00:00Z", status: "completed" },
    { scheduled_at: "2026-12-09T10:00:00Z", status: "no_show" },
  ] as const;

  it("skips a no-show for the interview that was held", () => {
    const values = lettersFor({ interviews: [...interviews] });

    expect(values["interview.date"]).toBe("December 5, 2026");
  });

  it("names no interview that still waits for its result", () => {
    const waiting = [
      { scheduled_at: "2026-12-09T10:00:00Z", status: "scheduled" },
    ] as const;

    const values = lettersFor({ interviews: [...waiting] });

    expect(values["interview.date"]).toBe("");
    expect(hasInterviewWithoutResult([...waiting], "2026-12-10")).toBe(true);
    // not held yet on the decision date, or already resolved
    expect(hasInterviewWithoutResult([...waiting], "2026-12-08")).toBe(false);
    expect(hasInterviewWithoutResult([...interviews], "2026-12-10")).toBe(
      false,
    );
  });

  it("leaves the interview clause out when there was only a no-show", () => {
    const values = lettersFor({ interviews: [interviews[1]] });

    const text = renderLetterBody(DEFAULT_LETTER_TEMPLATE.body, values);

    expect(text).not.toContain("співбесід");
  });
});

it.each([null, "", "   "])(
  "leaves the ID document empty when the number is %j",
  (document_number) => {
    for (const document_type of ["passport", "ua_id", null]) {
      const values = lettersFor({
        candidate: { document_type, document_number } as never,
        documentTypeLabel: document_type ? "Passport" : undefined,
      });

      expect(values["candidate.id_document"]).toBe("");
    }
  },
);

describe("dates of the letter", () => {
  afterEach(() => commands.setTimezone(""));

  it.each([
    ["America/Los_Angeles", "January 9, 2031"],
    ["Pacific/Kiritimati", "January 10, 2031"],
  ])(
    "prints calendar dates as stored and timestamps in local time (%s)",
    async (timezone, appliedOn) => {
      await commands.setTimezone(timezone);
      const at = "2031-01-10T02:00:00Z";

      const values = lettersFor({
        interviews: [{ scheduled_at: at, status: "completed" }],
      });

      expect(values["candidate.date_of_birth"]).toBe("April 2, 1996");
      expect(values["decision.date"]).toBe("March 4, 2031");
      expect(values["application.date"]).toBe(appliedOn);
      expect(values["interview.date"]).toBe(appliedOn);
    },
  );
});

it.each([
  [[], "REC-2026"],
  [["REC-2026"], "REC-2026-0001"],
  [["REC-2026", "REC-2026-0001"], "REC-2026-0002"],
])(
  "offers a number a format without [sequence] has not used (%j)",
  (used, offered) => {
    expect(nextFreeLetterNumber(used, "REC-[year]", 2026)).toBe(offered);
  },
);

it("ignores a number typed far out of range", () => {
  const format = "RL-[year]-[sequence]";
  const issued = ["RL-2026-0003", "RL-2026-9007199254740992"];
  expect(nextLetterSequence(issued, format, 2026)).toBe(4);
});
