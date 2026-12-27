import { generateApplications } from "./applications";
import { generateUnits } from "./units";
import { generateCandidateNotes } from "./candidateNotes";
import { generateCandidates } from "./candidates";
import { generateVacancies } from "./vacancies";
import { generatePipelines } from "./pipelines";
import { generateStaff } from "./staff";
import { generateTags } from "./tags";
import { generateTasks } from "./tasks";
import { generateLetters } from "./letters";
import { generateUnitContactPoints } from "./unitContactPoints";
import type { Db } from "./types";

export default (): Db => {
  const db = {} as Db;
  db.staff = generateStaff(db);
  db.tags = generateTags(db);
  Object.assign(db, generatePipelines(db));
  db.units = generateUnits(db);
  db.candidates = generateCandidates(db);
  db.unit_contact_points = generateUnitContactPoints(db);
  db.vacancies = generateVacancies(db);
  const { applications, changes, interviews } = generateApplications(db);
  db.applications = applications;
  db.application_stage_changes = changes;
  db.interviews = interviews;
  db.recommendation_letters = generateLetters(db);
  db.candidate_notes = generateCandidateNotes(db);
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
