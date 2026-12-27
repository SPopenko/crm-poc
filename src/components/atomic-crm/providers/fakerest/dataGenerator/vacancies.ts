import { datatype, lorem, random } from "faker/locale/en_US";

import type { Vacancy, VacancyStatus } from "../../../types";
import {
  VACANCY_TITLES,
  LOCATIONS,
  POSITION_CODES,
  WHO_CAN_APPLY,
} from "./catalog";
import type { Db } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

const STATUSES: VacancyStatus[] = [
  ...Array<VacancyStatus>(20).fill("active"),
  "filled",
  "filled",
  "cancelled",
];

const toDateString = (date: Date) => date.toISOString().slice(0, 10);

/** Vacancies at the units, mostly open */
export const generateVacancies = (db: Db): Vacancy[] =>
  STATUSES.map((status, index) => {
    const unit = db.units[index % db.units.length];
    const { title, skills } = random.arrayElement(VACANCY_TITLES);
    const salaryMin = datatype.number({ min: 50, max: 140 }) * 1000;
    const openedAt = new Date(
      Date.now() - datatype.number({ min: 10, max: 150 }) * DAY_MS,
    );
    const createdAt = new Date(openedAt.getTime() - DAY_MS).toISOString();
    const contactPoints = db.unit_contact_points.filter(
      (point) => point.unit_id === unit.id,
    );
    // the last two active vacancies are unassigned: a recruiter can take them
    const isUnassigned =
      status === "active" && index >= STATUSES.length - 8 && index % 4 === 0;
    return {
      id: index + 1,
      title,
      unit_id: unit.id,
      pipeline_id: db.pipelines.find((pipeline) => pipeline.is_default)!.id,
      status,
      location: random.arrayElement(LOCATIONS),
      workplace: random.arrayElement(["on_site", "hybrid", "remote"]),
      employment_type: random.arrayElement([
        "permanent",
        "contract",
        "temporary",
      ] as const),
      salary_min: salaryMin,
      salary_max: salaryMin + datatype.number({ min: 10, max: 40 }) * 1000,
      // a few vacancies hire several people, so "filled" needs several recommendations
      openings: index % 7 === 0 ? 2 : 1,
      skills,
      description: lorem.paragraphs(2),
      staff_id: isUnassigned ? null : random.arrayElement(db.staff).id,
      position_code: random.arrayElement(POSITION_CODES),
      who_can_apply: random.arrayElement(WHO_CAN_APPLY),
      decision_maker_id: contactPoints.length
        ? random.arrayElement(contactPoints).id
        : null,
      closure_reason:
        status === "filled"
          ? "filled"
          : status === "cancelled"
            ? "cancelled-by-unit"
            : null,
      is_public: status === "active" && datatype.number(2) > 0,
      opened_at: toDateString(openedAt),
      closed_at: null,
      created_at: createdAt,
    } satisfies Vacancy;
  });
