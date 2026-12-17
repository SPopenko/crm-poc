import { toExportedCandidate } from "./contactsExporter";
import type { Contact, Sale, Tag } from "../types";

describe("toExportedCandidate", () => {
  it("exports only candidate fields, with readable recruiter, tags and emails", () => {
    const contact = {
      id: 1,
      first_name: "Ira",
      last_name: "Koval",
      gender: "female",
      status: "cold",
      background: "",
      tags: [5],
      sales_id: 2,
      candidate_code: "UA-000001-c",
      skills: ["First aid", "Radio"],
      email_jsonb: [{ email: "ira@example.com", type: "Work" }],
      phone_jsonb: [],
      company_id: 9,
      has_newsletter: true,
      avatar: { src: "x" },
    } as unknown as Contact;

    const row = toExportedCandidate(
      contact,
      { 2: { first_name: "Alice", last_name: "Lead" } as Sale },
      { 5: { id: 5, name: "priority" } as Tag },
    );

    expect(row).toMatchObject({
      candidate_id: "UA-000001-c",
      recruiter: "Alice Lead",
      tags: "priority",
      skills: "First aid, Radio",
      email_work: "ira@example.com",
    });
    expect(Object.keys(row)).not.toEqual(
      expect.arrayContaining(["company_id", "email_jsonb", "avatar.src"]),
    );
  });
});
