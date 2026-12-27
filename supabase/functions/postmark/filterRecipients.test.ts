// @vitest-environment node
import { describe, expect, it } from "vitest";
import { filterRecipients } from "./filterRecipients";

const OPTIONS = {
  inboundEmail: "crm@inbound.test",
  staffEmails: ["rita@agency.test", "rita@home.test"],
};

const to = (...emails: string[]) =>
  emails.map((Email) => ({ Email, Name: "" }));

describe("filterRecipients", () => {
  it("keeps the candidate of a candidate, colleague and inbound To line", () => {
    const recipients = to(
      "ann@mail.test",
      "rita@agency.test",
      "crm@inbound.test",
    );

    expect(filterRecipients(recipients, OPTIONS)).toEqual(to("ann@mail.test"));
  });

  it("drops staff and inbound addresses in any letter case", () => {
    const recipients = to("Rita@Home.Test", "CRM@Inbound.test");

    expect(filterRecipients(recipients, OPTIONS)).toEqual([]);
  });

  it("lists an address once and keeps the order", () => {
    const recipients = to("bob@mail.test", "ann@mail.test", "Bob@Mail.test");

    expect(filterRecipients(recipients, OPTIONS)).toEqual(
      to("bob@mail.test", "ann@mail.test"),
    );
  });

  it("filters staff and duplicates without an inbound address", () => {
    const recipients = to("rita@agency.test", "a@mail.test", "a@mail.test");

    expect(
      filterRecipients(recipients, { ...OPTIONS, inboundEmail: "" }),
    ).toEqual(to("a@mail.test"));
  });

  it("keeps an entry without an address", () => {
    const recipients = [{ Name: "Nobody" }, ...to("")];

    expect(
      filterRecipients(recipients, { ...OPTIONS, inboundEmail: "" }),
    ).toEqual(recipients);
  });
});
