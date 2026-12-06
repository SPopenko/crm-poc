import { datatype, lorem, random } from "faker/locale/en_US";

import { defaultNoteTypes } from "../../../root/defaultConfiguration";
import type { ContactNote } from "../../../types";
import type { Db } from "./types";
import { randomDate } from "./utils";

/** Typed activity notes; about a third are linked to one of the candidate's applications */
export const generateContactNotes = (db: Db, size = 900): ContactNote[] => {
  return Array.from(Array(size).keys()).map((id) => {
    const contact = random.arrayElement(db.contacts);
    const date = randomDate(new Date(contact.first_seen));
    contact.last_seen =
      date > new Date(contact.last_seen)
        ? date.toISOString()
        : contact.last_seen;
    const applications = db.applications.filter(
      (application) => application.contact_id === contact.id,
    );
    const application =
      applications.length && datatype.boolean()
        ? random.arrayElement(applications)
        : undefined;
    return {
      id,
      contact_id: contact.id,
      text: lorem.paragraphs(datatype.number({ min: 1, max: 3 })),
      date: date.toISOString(),
      sales_id: contact.sales_id!,
      status: contact.status,
      type: random.arrayElement(defaultNoteTypes).value,
      application_id: application?.id ?? null,
    };
  });
};
