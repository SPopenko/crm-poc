import { internet, name, phone, random } from "faker/locale/en_US";

import type { UnitContactPoint } from "../../../types";
import { CONTACT_POINT_ROLES } from "./catalog";
import type { Db } from "./types";

const CONTACT_POINTS_PER_UNIT = 3;

/** A few people at every unit; each vacancy later names one as decision-maker */
export const generateUnitContactPoints = (db: Db): UnitContactPoint[] =>
  db.companies.flatMap((company, unitIndex) =>
    Array.from(Array(CONTACT_POINTS_PER_UNIT).keys()).map((offset) => {
      const firstName = name.firstName();
      const lastName = name.lastName();
      company.nb_contact_points = (company.nb_contact_points ?? 0) + 1;
      return {
        id: unitIndex * CONTACT_POINTS_PER_UNIT + offset + 1,
        company_id: company.id,
        name: `${firstName} ${lastName}`,
        role: random.arrayElement(CONTACT_POINT_ROLES),
        phone: phone.phoneNumber(),
        email: internet.email(firstName, lastName).toLowerCase(),
        created_at: company.created_at,
      };
    }),
  );
