import { generateApplications } from "./applications";
import { generateCompanies } from "./companies";
import { generateContactNotes } from "./contactNotes";
import { generateContacts } from "./contacts";
import { generateJobs } from "./jobs";
import { generatePipelines } from "./pipelines";
import { generateSales } from "./sales";
import { generateTags } from "./tags";
import { generateTasks } from "./tasks";
import { generateLetters } from "./letters";
import { generateUnitContactPoints } from "./unitContactPoints";
import type { Db } from "./types";

export default (): Db => {
  const db = {} as Db;
  db.sales = generateSales(db);
  db.tags = generateTags(db);
  Object.assign(db, generatePipelines(db));
  db.companies = generateCompanies(db);
  db.contacts = generateContacts(db);
  db.unit_contact_points = generateUnitContactPoints(db);
  db.jobs = generateJobs(db);
  const { applications, changes, interviews, offers, placements } =
    generateApplications(db);
  db.applications = applications;
  db.application_stage_changes = changes;
  db.interviews = interviews;
  db.offers = offers;
  db.placements = placements;
  db.recommendation_letters = generateLetters(db);
  db.contact_notes = generateContactNotes(db);
  db.tasks = generateTasks(db);
  db.audit_log = [];
  db.candidate_id_aliases = [];
  db.configuration = [
    {
      id: 1,
      config: {} as Db["configuration"][number]["config"],
    },
  ];

  return db;
};
