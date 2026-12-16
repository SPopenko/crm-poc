import {
  datatype,
  internet,
  lorem,
  name,
  phone,
  random,
} from "faker/locale/en_US";

import {
  defaultCandidateSources,
  defaultCandidateStatuses,
} from "../../../root/defaultConfiguration";
import { contactGender } from "../../../contacts/contactModel";
import type { Company, Contact, ContactType } from "../../../types";
import { issueNextCandidateId } from "../../commons/candidateId";
import {
  CANDIDATE_TITLES,
  CIVILIAN_JOBS,
  DOCUMENT_TYPES,
  FOREIGN_CITIZENSHIPS,
  HIRING_MANAGER_TITLES,
  LOCATIONS,
  SKILLS,
} from "./catalog";
import type { Db } from "./types";
import { randomDate, weightedBoolean } from "./utils";

const HIRING_MANAGERS_PER_CLIENT = 2;
const NB_AVAILABLE_PICTURES = 223;
const DAY_MS = 24 * 60 * 60 * 1000;

const getRandomContactDetailsType = () =>
  random.arrayElement(["Work", "Home", "Other"]) as "Work" | "Home" | "Other";

const toDateString = (date: Date) => date.toISOString().slice(0, 10);

/**
 * Hiring managers (client_contact, attached to a client) then candidates (no
 * client: their current employer is free text). Placed statuses are set later,
 * by the applications generator.
 */
export const generateContacts = (
  db: Db,
  nbCandidates = 260,
): Required<Contact>[] => {
  let nbPictures = 0;

  const buildContact = (
    id: number,
    contactType: ContactType,
    company: Company | undefined,
  ): Required<Contact> => {
    const hasAvatar = weightedBoolean(35) && nbPictures < NB_AVAILABLE_PICTURES;
    const gender = random.arrayElement(contactGender).value;
    const first_name = name.firstName(gender === "male" ? 0 : 1);
    const last_name = name.lastName();
    const avatar = {
      src: hasAvatar
        ? `https://marmelab.com/posters/avatar-${223 - nbPictures}.jpeg`
        : undefined,
    };
    if (hasAvatar) nbPictures++;
    const isCandidate = contactType === "candidate";
    const first_seen = randomDate(
      company ? new Date(company.created_at) : undefined,
    ).toISOString();
    const skills = isCandidate
      ? random.arrayElements(SKILLS, datatype.number({ min: 2, max: 5 }))
      : [];
    const availableInDays = random.arrayElement([-30, 0, 14, 30, 60, null]);
    const consentDate = randomDate(new Date(first_seen));
    return {
      id,
      first_name,
      last_name,
      gender,
      pronouns: random.arrayElement(["she/her", "he/him", "they/them", null]),
      title: isCandidate
        ? random.arrayElement(CANDIDATE_TITLES)
        : random.arrayElement(HIRING_MANAGER_TITLES),
      company_id: company?.id ?? null,
      company_name: company?.name ?? "",
      email_jsonb: [
        {
          email: internet.email(first_name, last_name),
          type: getRandomContactDetailsType(),
        },
      ],
      phone_jsonb: [
        { number: phone.phoneNumber(), type: getRandomContactDetailsType() },
      ],
      background: isCandidate
        ? `${datatype.number({ min: 2, max: 15 })} years of experience. ${lorem.sentence()}`
        : lorem.sentence(),
      avatar,
      first_seen,
      last_seen: first_seen,
      has_newsletter: weightedBoolean(30),
      status: isCandidate
        ? random.arrayElement(
            defaultCandidateStatuses.filter(
              (status) => status.value !== "placed",
            ),
          ).value
        : "",
      tags: isCandidate
        ? random
            .arrayElements(db.tags, random.arrayElement([0, 0, 0, 1, 1, 2]))
            .map((tag) => tag.id)
        : [],
      sales_id: company?.sales_id ?? random.arrayElement(db.sales).id,
      nb_tasks: 0,
      linkedin_url:
        `https://www.linkedin.com/in/${first_name}-${last_name}`.toLowerCase(),
      contact_type: contactType,
      current_company: isCandidate
        ? random.arrayElement([
            "Acme Corp",
            "Globex",
            "Initech",
            "Umbrella Labs",
            "Hooli",
            "Stark Industries",
            "Wayne Tech",
            "Freelance",
          ])
        : null,
      location: random.arrayElement(LOCATIONS),
      skills,
      expected_salary: isCandidate
        ? datatype.number({ min: 45, max: 180 }) * 1000
        : null,
      available_from:
        isCandidate && availableInDays != null
          ? toDateString(new Date(Date.now() + availableInDays * DAY_MS))
          : null,
      source: isCandidate
        ? random.arrayElement(defaultCandidateSources).value
        : null,
      consent_legal_basis: isCandidate
        ? random.arrayElement(["consent", "legitimate_interest"])
        : null,
      consent_date: isCandidate ? toDateString(consentDate) : null,
      resume: null,
      resume_text: isCandidate
        ? `${skills.join(", ")}. ${lorem.paragraph()}`
        : null,
      active_applications: 0,
      date_of_birth: isCandidate
        ? toDateString(
            new Date(
              Date.now() - datatype.number({ min: 20, max: 45 }) * 365 * DAY_MS,
            ),
          )
        : null,
      // about three in four candidates are Ukrainian citizens
      citizenship: isCandidate
        ? datatype.number(3) === 0
          ? random.arrayElement(FOREIGN_CITIZENSHIPS)
          : "UA"
        : null,
      civilian_job: isCandidate ? random.arrayElement(CIVILIAN_JOBS) : null,
      city: isCandidate ? random.arrayElement(LOCATIONS) : null,
      document_type: isCandidate ? random.arrayElement(DOCUMENT_TYPES) : null,
      document_number: isCandidate
        ? random.alphaNumeric(9).toUpperCase()
        : null,
      consent_source: isCandidate
        ? random.arrayElement(["Application form", "Entered by a recruiter"])
        : null,
      candidate_code: null,
      intake: null,
    };
  };

  const hiringManagers = db.companies.flatMap((company, index) =>
    Array.from(Array(HIRING_MANAGERS_PER_CLIENT).keys()).map((offset) => {
      company.nb_contacts = (company.nb_contacts ?? 0) + 1;
      return buildContact(
        index * HIRING_MANAGERS_PER_CLIENT + offset,
        "client_contact",
        company,
      );
    }),
  );
  const candidates = Array.from(Array(nbCandidates).keys()).map((offset) =>
    buildContact(hiringManagers.length + offset, "candidate", undefined),
  );
  // permanent IDs, issued in creation order from two sequences (UA- and FN-)
  const issued: string[] = [];
  candidates.forEach((candidate) => {
    candidate.candidate_code = issueNextCandidateId(
      candidate.citizenship,
      issued,
    );
    issued.push(candidate.candidate_code);
  });
  return [...hiringManagers, ...candidates];
};
