import { datatype, lorem, random } from "faker/locale/en_US";

import { defaultTaskTypes } from "../../../root/defaultConfiguration";
import type { Task } from "../../../types";
import type { Db } from "./types";
import { randomDate } from "./utils";

export const generateTasks = (db: Db, size = 320) => {
  return Array.from(Array(size).keys()).map<Task>((id) => {
    const candidate = random.arrayElement(db.candidates);
    candidate.nb_tasks = (candidate.nb_tasks ?? 0) + 1;
    const applications = db.applications.filter(
      (application) => application.candidate_id === candidate.id,
    );
    return {
      id,
      candidate_id: candidate.id,
      type: random.arrayElement(defaultTaskTypes).value,
      text: lorem.sentence(),
      due_date: randomDate(
        datatype.boolean() ? new Date() : new Date(candidate.first_seen),
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      ).toISOString(),
      done_date: undefined,
      staff_id: 0,
      created_at: randomDate(new Date(candidate.first_seen)).toISOString(),
      application_id:
        applications.length && datatype.boolean()
          ? random.arrayElement(applications).id
          : null,
    };
  });
};
