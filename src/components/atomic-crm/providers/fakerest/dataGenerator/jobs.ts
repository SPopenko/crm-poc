import { datatype, lorem, random } from "faker/locale/en_US";

import type { Job, JobStatus } from "../../../types";
import {
  JOB_TITLES,
  LOCATIONS,
  POSITION_CODES,
  WHO_CAN_APPLY,
} from "./catalog";
import type { Db } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

const STATUSES: JobStatus[] = [
  ...Array<JobStatus>(20).fill("active"),
  "filled",
  "filled",
  "cancelled",
];

const toDateString = (date: Date) => date.toISOString().slice(0, 10);

/** Jobs of every job type, at the clients, mostly open */
export const generateJobs = (db: Db): Job[] =>
  STATUSES.map((status, index) => {
    const company = db.companies[index % db.companies.length];
    const hiringManagers = db.contacts.filter(
      (contact) =>
        contact.contact_type === "client_contact" &&
        contact.company_id === company.id,
    );
    // every job type is used: the first four jobs take one each
    const jobType = db.job_types[index < 4 ? index : datatype.number(3)];
    const { title, skills } = random.arrayElement(JOB_TITLES);
    const salaryMin = datatype.number({ min: 50, max: 140 }) * 1000;
    const openedAt = new Date(
      Date.now() - datatype.number({ min: 10, max: 150 }) * DAY_MS,
    );
    const createdAt = new Date(openedAt.getTime() - DAY_MS).toISOString();
    const contactPoints = db.unit_contact_points.filter(
      (point) => point.company_id === company.id,
    );
    // the last two active vacancies are unassigned: a recruiter can take them
    const isUnassigned =
      status === "active" && index >= STATUSES.length - 8 && index % 4 === 0;
    return {
      id: index + 1,
      title,
      company_id: company.id,
      hiring_manager_id: hiringManagers.length
        ? random.arrayElement(hiringManagers).id
        : null,
      job_type_id: jobType.id,
      pipeline_id: jobType.pipeline_id,
      status,
      location: random.arrayElement(LOCATIONS),
      workplace: random.arrayElement(["on_site", "hybrid", "remote"]),
      employment_type: jobType.default_employment_type ?? "permanent",
      salary_min: salaryMin,
      salary_max: salaryMin + datatype.number({ min: 10, max: 40 }) * 1000,
      fee_percent: datatype.number(4) === 0 ? 25 : null,
      // a few jobs hire several people, so "filled" needs several placements
      openings: index % 7 === 0 ? 2 : 1,
      skills,
      description: lorem.paragraphs(2),
      sales_id: isUnassigned ? null : random.arrayElement(db.sales).id,
      position_code: random.arrayElement(POSITION_CODES),
      who_can_apply: random.arrayElement(WHO_CAN_APPLY),
      decision_maker_id: contactPoints.length
        ? random.arrayElement(contactPoints).id
        : null,
      closure_reason:
        status === "filled"
          ? "Position filled"
          : status === "cancelled"
            ? "No longer needed"
            : null,
      is_public: status === "active" && datatype.number(2) > 0,
      opened_at: toDateString(openedAt),
      closed_at: null,
      created_at: createdAt,
    } satisfies Job;
  });
