import { address, datatype, lorem, phone, random } from "faker/locale/en_US";

import { CITIES_BY_REGION, UNIT_KINDS } from "./catalog";
import { randomDate } from "./utils";
import type { Unit, RAFile } from "../../../types";
import type { Db } from "./types";

const REGIONS = Object.keys(
  CITIES_BY_REGION,
) as (keyof typeof CITIES_BY_REGION)[];

/** Every region and kind pair gets one unit before a name needs a number */
const NB_UNIQUE_NAMES = REGIONS.length * UNIT_KINDS.length;

/** Units */
export const generateUnits = (db: Db, size = 24): Required<Unit>[] => {
  return Array.from(Array(size).keys()).map((id) => {
    const region = REGIONS[id % REGIONS.length];
    const { unit_type, label } = UNIT_KINDS[id % UNIT_KINDS.length];
    const round = Math.floor(id / NB_UNIQUE_NAMES);
    const name = `${region} ${label}${round ? ` ${round + 1}` : ""}`;
    return {
      id,
      name: name,
      // No picture: the initial is shown. Not null, so that seeding Supabase
      // does not make the database look up a favicon.
      logo: { title: name, src: "" } as RAFile,
      website: `https://www.example.org/${name.toLowerCase().replace(/ /g, "-")}`,
      phone_number: phone.phoneNumber(),
      address: address.streetAddress(),
      city: random.arrayElement(CITIES_BY_REGION[region]),
      nb_open_vacancies: 0,
      // at least 1/3rd of units for Jane Doe
      staff_id: datatype.number(2) === 0 ? 0 : random.arrayElement(db.staff).id,
      created_at: randomDate(
        new Date(Date.now() - 3 * 365 * 24 * 60 * 60 * 1000),
        new Date(Date.now() - 120 * 24 * 60 * 60 * 1000),
      ).toISOString(),
      description: lorem.paragraph(),
      country: "Ukraine",
      unit_type,
      region,
      notes: lorem.sentence(),
      nb_contact_points: 0,
      open_recruiter_ids: [],
      nb_unassigned_open_vacancies: 0,
    };
  });
};
