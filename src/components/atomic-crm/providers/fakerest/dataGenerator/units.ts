import {
  address,
  company,
  datatype,
  internet,
  lorem,
  phone,
  random,
} from "faker/locale/en_US";

import { UNIT_REGIONS, UNIT_TYPES } from "./catalog";
import { randomDate } from "./utils";
import { defaultUnitSectors } from "../../../root/defaultConfiguration";
import type { Unit, RAFile } from "../../../types";
import type { Db } from "./types";

const regex = /\W+/;

/** Units */
export const generateUnits = (db: Db, size = 24): Required<Unit>[] => {
  return Array.from(Array(size).keys()).map((id) => {
    const name = company.companyName();
    return {
      id,
      name: name,
      logo: {
        title: lorem.text(1),
        src: `https://marmelab.com/react-admin-crm/logos/${id}.png`,
      } as RAFile,
      sector: random.arrayElement(defaultUnitSectors).value,
      linkedin_url: `https://www.linkedin.com/unit/${name
        .toLowerCase()
        .replace(regex, "_")}`,
      website: internet.url(),
      phone_number: phone.phoneNumber(),
      address: address.streetAddress(),
      city: address.city(),
      nb_candidates: 0,
      nb_open_vacancies: 0,
      // at least 1/3rd of units for Jane Doe
      staff_id: datatype.number(2) === 0 ? 0 : random.arrayElement(db.staff).id,
      created_at: randomDate(
        new Date(Date.now() - 3 * 365 * 24 * 60 * 60 * 1000),
        new Date(Date.now() - 120 * 24 * 60 * 60 * 1000),
      ).toISOString(),
      description: lorem.paragraph(),
      country: random.arrayElement(["USA", "France", "UK", "Germany"]),
      context_links: [],
      unit_type: random.arrayElement(UNIT_TYPES),
      region: random.arrayElement(UNIT_REGIONS),
      notes: lorem.sentence(),
      nb_contact_points: 0,
      open_recruiter_ids: [],
      nb_unassigned_open_vacancies: 0,
    };
  });
};
