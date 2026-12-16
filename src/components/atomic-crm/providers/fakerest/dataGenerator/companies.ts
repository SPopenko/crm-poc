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
import { defaultCompanySectors } from "../../../root/defaultConfiguration";
import type { Company, RAFile } from "../../../types";
import type { Db } from "./types";

const sizes = [1, 10, 50, 250, 500];

const regex = /\W+/;

/** Units (v1 clients): fee terms stay until story #86 removes them */
export const generateCompanies = (db: Db, size = 24): Required<Company>[] => {
  return Array.from(Array(size).keys()).map((id) => {
    const name = company.companyName();
    const isRetained = datatype.number(4) === 0;
    return {
      id,
      name: name,
      logo: {
        title: lorem.text(1),
        src: `https://marmelab.com/react-admin-crm/logos/${id}.png`,
      } as RAFile,
      sector: random.arrayElement(defaultCompanySectors).value,
      size: random.arrayElement(sizes) as 1 | 10 | 50 | 250 | 500,
      linkedin_url: `https://www.linkedin.com/company/${name
        .toLowerCase()
        .replace(regex, "_")}`,
      website: internet.url(),
      phone_number: phone.phoneNumber(),
      address: address.streetAddress(),
      zipcode: address.zipCode(),
      city: address.city(),
      state_abbr: address.stateAbbr(),
      nb_contacts: 0,
      nb_open_jobs: 0,
      // at least 1/3rd of clients for Jane Doe
      sales_id: datatype.number(2) === 0 ? 0 : random.arrayElement(db.sales).id,
      created_at: randomDate(
        new Date(Date.now() - 3 * 365 * 24 * 60 * 60 * 1000),
        new Date(Date.now() - 120 * 24 * 60 * 60 * 1000),
      ).toISOString(),
      description: lorem.paragraph(),
      revenue: random.arrayElement(["$1M", "$10M", "$100M", "$1B"]),
      tax_identifier: random.alphaNumeric(10),
      country: random.arrayElement(["USA", "France", "UK", "Germany"]),
      context_links: [],
      fee_percent: random.arrayElement([null, 15, 18, 20, 22, 25]),
      fee_type: isRetained ? "retained" : "contingency",
      retainer_amount: isRetained
        ? random.arrayElement([10000, 15000, 25000])
        : null,
      exclusive: isRetained || datatype.number(3) === 0,
      guarantee_days: random.arrayElement([null, null, 60, 90, 180]),
      unit_type: random.arrayElement(UNIT_TYPES),
      region: random.arrayElement(UNIT_REGIONS),
      notes: lorem.sentence(),
      nb_contact_points: 0,
      open_recruiter_ids: [],
      nb_unassigned_open_jobs: 0,
    };
  });
};
