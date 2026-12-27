import { datatype, lorem, random } from "faker/locale/en_US";

import { defaultNoteTypes } from "../../../root/defaultConfiguration";
import type { CandidateNote } from "../../../types";
import type { Db } from "./types";
import { randomDate } from "./utils";

/** Typed activity notes; about a third are linked to one of the candidate's applications */
export const generateCandidateNotes = (db: Db, size = 900): CandidateNote[] => {
  return Array.from(Array(size).keys()).map((id) => {
    const candidate = random.arrayElement(db.candidates);
    const date = randomDate(new Date(candidate.first_seen));
    candidate.last_seen =
      date > new Date(candidate.last_seen)
        ? date.toISOString()
        : candidate.last_seen;
    const applications = db.applications.filter(
      (application) => application.candidate_id === candidate.id,
    );
    const application =
      applications.length && datatype.boolean()
        ? random.arrayElement(applications)
        : undefined;
    return {
      id,
      candidate_id: candidate.id,
      text: lorem.paragraphs(datatype.number({ min: 1, max: 3 })),
      date: date.toISOString(),
      staff_id: candidate.staff_id!,
      status: candidate.status,
      type: random.arrayElement(defaultNoteTypes).value,
      application_id: application?.id ?? null,
    };
  });
};
