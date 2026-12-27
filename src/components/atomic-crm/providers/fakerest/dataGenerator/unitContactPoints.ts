import { internet, name, phone, random } from "faker/locale/en_US";

import type { UnitContactPoint } from "../../../types";
import { CONTACT_POINT_ROLES } from "./catalog";
import type { Db } from "./types";

const CONTACT_POINTS_PER_UNIT = 3;

/** A few people at every unit; each vacancy later names one as decision-maker */
export const generateUnitContactPoints = (db: Db): UnitContactPoint[] =>
  db.units.flatMap((unit, unitIndex) =>
    Array.from(Array(CONTACT_POINTS_PER_UNIT).keys()).map((offset) => {
      const firstName = name.firstName();
      const lastName = name.lastName();
      unit.nb_contact_points = (unit.nb_contact_points ?? 0) + 1;
      return {
        id: unitIndex * CONTACT_POINTS_PER_UNIT + offset + 1,
        unit_id: unit.id,
        name: `${firstName} ${lastName}`,
        role: random.arrayElement(CONTACT_POINT_ROLES),
        phone: phone.phoneNumber(),
        email: internet.exampleEmail(firstName, lastName).toLowerCase(),
        created_at: unit.created_at,
      };
    }),
  );
