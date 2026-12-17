import {
  buildLetterValues,
  DEFAULT_LETTER_TEMPLATE,
  findMissingRequiredFields,
  formatLetterNumber,
  nextLetterSequence,
  renderLetterBody,
  sampleLetterValues,
} from "./letterTemplate";

describe("letterTemplate", () => {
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
      findMissingRequiredFields("Doc: [candidate.id_document]", values),
    ).toEqual(["ID document"]);
    expect(findMissingRequiredFields("No fields here", values)).toEqual([]);
  });

  it("formats the number with the year and a padded sequence", () => {
    expect(formatLetterNumber("RL-[year]-[sequence]", 2026, 7)).toBe(
      "RL-2026-0007",
    );
  });

  it("counts the sequence per year", () => {
    const issued = [
      "2026-01-03T10:00:00Z",
      "2026-06-01T10:00:00Z",
      "2025-12-30T10:00:00Z",
    ];

    expect(nextLetterSequence(issued, 2026)).toBe(3);
    expect(nextLetterSequence(issued, 2027)).toBe(1);
  });

  it("uses the latest non-cancelled interview and joins the document", () => {
    const values = buildLetterValues({
      contact: {
        first_name: "Ann",
        last_name: "Lee",
        date_of_birth: "1990-01-02",
        citizenship: "Ukraine",
        document_type: "passport",
        document_number: "AB 1",
      },
      job: { title: "Technician", position_code: "7" },
      company: { name: "Unit A" },
      application: { created_at: "2026-12-01T00:00:00Z" },
      interviews: [
        { scheduled_at: "2026-12-05T10:00:00Z", status: "completed" },
        { scheduled_at: "2026-12-09T10:00:00Z", status: "cancelled" },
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
