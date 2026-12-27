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
import { candidateGender } from "../../../candidates/candidateModel";
import type { Unit, Candidate } from "../../../types";
import { issueNextCandidateId } from "../../commons/candidateId";
import {
  CANDIDATE_TITLES,
  CIVILIAN_JOBS,
  DOCUMENT_TYPES,
  FOREIGN_CITIZENSHIPS,
  LOCATIONS,
  SKILLS,
} from "./catalog";
import type { Db } from "./types";
import { randomDate, weightedBoolean } from "./utils";

const NB_AVAILABLE_PICTURES = 223;
const DAY_MS = 24 * 60 * 60 * 1000;

const getRandomCandidateDetailsType = () =>
  random.arrayElement(["Work", "Home", "Other"]) as "Work" | "Home" | "Other";

const toDateString = (date: Date) => date.toISOString().slice(0, 10);

/**
 * Candidates: their current employer is free text, not a unit.
 */
export const generateCandidates = (
  db: Db,
  nbCandidates = 260,
): Required<Candidate>[] => {
  let nbPictures = 0;

  const buildCandidate = (
    id: number,
    unit: Unit | undefined,
  ): Required<Candidate> => {
    const hasAvatar = weightedBoolean(35) && nbPictures < NB_AVAILABLE_PICTURES;
    const gender = random.arrayElement(candidateGender).value;
    const first_name = name.firstName(gender === "male" ? 0 : 1);
    const last_name = name.lastName();
    const avatar = {
      src: hasAvatar
        ? `https://marmelab.com/posters/avatar-${223 - nbPictures}.jpeg`
        : undefined,
    };
    if (hasAvatar) nbPictures++;
    const first_seen = randomDate(
      unit ? new Date(unit.created_at) : undefined,
    ).toISOString();
    const skills = random.arrayElements(
      SKILLS,
      datatype.number({ min: 2, max: 5 }),
    );
    const availableInDays = random.arrayElement([-30, 0, 14, 30, 60, null]);
    const consentDate = randomDate(new Date(first_seen));
    return {
      id,
      first_name,
      last_name,
      gender,
      pronouns: random.arrayElement(["she/her", "he/him", "they/them", null]),
      title: random.arrayElement(CANDIDATE_TITLES),
      unit_id: unit?.id ?? null,
      unit_name: unit?.name ?? "",
      email_jsonb: [
        {
          email: internet.email(first_name, last_name),
          type: getRandomCandidateDetailsType(),
        },
      ],
      phone_jsonb: [
        { number: phone.phoneNumber(), type: getRandomCandidateDetailsType() },
      ],
      background: `${datatype.number({ min: 2, max: 15 })} years of experience. ${lorem.sentence()}`,
      avatar,
      first_seen,
      last_seen: first_seen,
      has_newsletter: weightedBoolean(30),
      status: random.arrayElement(defaultCandidateStatuses).value,
      tags: random
        .arrayElements(db.tags, random.arrayElement([0, 0, 0, 1, 1, 2]))
        .map((tag) => tag.id),
      staff_id: unit?.staff_id ?? random.arrayElement(db.staff).id,
      nb_tasks: 0,
      linkedin_url:
        `https://www.linkedin.com/in/${first_name}-${last_name}`.toLowerCase(),
      current_company: random.arrayElement([
        "Acme Corp",
        "Globex",
        "Initech",
        "Umbrella Labs",
        "Hooli",
        "Stark Industries",
        "Wayne Tech",
        "Freelance",
      ]),
      location: random.arrayElement(LOCATIONS),
      skills,
      expected_salary: datatype.number({ min: 45, max: 180 }) * 1000,
      available_from:
        availableInDays != null
          ? toDateString(new Date(Date.now() + availableInDays * DAY_MS))
          : null,
      source: random.arrayElement(defaultCandidateSources).value,
      consent_legal_basis: random.arrayElement([
        "consent",
        "legitimate_interest",
      ]),
      consent_date: toDateString(consentDate),
      resume: null,
      resume_text: `${skills.join(", ")}. ${lorem.paragraph()}`,
      active_applications: 0,
      date_of_birth: toDateString(
        new Date(
          Date.now() - datatype.number({ min: 20, max: 45 }) * 365 * DAY_MS,
        ),
      ),
      // about three in four candidates are Ukrainian citizens
      citizenship:
        datatype.number(3) === 0
          ? random.arrayElement(FOREIGN_CITIZENSHIPS)
          : "UA",
      civilian_job: random.arrayElement(CIVILIAN_JOBS),
      city: random.arrayElement(LOCATIONS),
      document_type: random.arrayElement(DOCUMENT_TYPES),
      document_number: random.alphaNumeric(9).toUpperCase(),
      consent_source: random.arrayElement([
        "Application form",
        "Entered by a recruiter",
      ]),
      candidate_code: null,
      intake: null,
    };
  };

  const candidates = Array.from(Array(nbCandidates).keys()).map((offset) =>
    buildCandidate(offset, undefined),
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
  return candidates;
};
