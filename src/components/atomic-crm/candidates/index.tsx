import type { Candidate } from "../types";
import { CandidateCreate } from "./CandidateCreate";
import { CandidateEdit } from "./CandidateEdit";
import { CandidateList } from "./CandidateList";
import { CandidateShow } from "./CandidateShow";

export default {
  list: CandidateList,
  show: CandidateShow,
  edit: CandidateEdit,
  create: CandidateCreate,
  recordRepresentation: (record: Candidate) =>
    record?.first_name + " " + record?.last_name,
};
