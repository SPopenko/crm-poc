/**
 * Ties the record types to the generated database types (database.types.ts,
 * `npm run gen:types`): typecheck fails when a record type names a field its
 * table or view does not have, or gives a column a type it cannot hold.
 */
import type {
  Application,
  ApplicationStageChange,
  ApplicationSummary,
  AuditLogEntry,
  CandidateIdAlias,
  Unit,
  Candidate,
  CandidateNote,
  Interview,
  InterviewSummary,
  Vacancy,
  VacancySummary,
  Pipeline,
  PipelineStage,
  RecommendationLetter,
  StaffMember,
  Submission,
  Tag,
  Task,
  UnitContactPoint,
} from "../../types";
import type { Database } from "./database.types";

type Schema = Database["public"];
type Relations = Schema["Tables"] & Schema["Views"];
type Row<Name extends keyof Relations> = Relations[Name]["Row"];

// A jsonb (or jsonb[]) column takes whatever the record type says it holds
type Json = Database["public"]["Tables"]["candidates"]["Row"]["email_jsonb"];
type Element<Value> = Value extends (infer Item)[] ? Item : Value;
type Fits<Field, Column> =
  NonNullable<Json> extends NonNullable<Element<NonNullable<Column>>>
    ? true
    : [NonNullable<Field>] extends [NonNullable<Column>]
      ? true
      : [NonNullable<Column>] extends [NonNullable<Field>]
        ? true
        : false;

/** Fields that are not columns, or not of the column's type */
type Mismatches<
  Type,
  Name extends keyof Relations,
  ClientOnly extends keyof Type = never,
> = {
  [Field in Exclude<keyof Type, ClientOnly>]-?: Field extends keyof Row<Name>
    ? Fits<Type[Field], Row<Name>[Field]> extends true
      ? never
      : Field
    : Field;
}[Exclude<keyof Type, ClientOnly>];

// The error names the offending fields
type NoMismatch<Fields extends never> = Fields;

export type DatabaseTypeChecks = [
  NoMismatch<Mismatches<Application, "applications">>,
  NoMismatch<Mismatches<ApplicationStageChange, "application_stage_changes">>,
  NoMismatch<Mismatches<ApplicationSummary, "applications_summary">>,
  NoMismatch<Mismatches<AuditLogEntry, "audit_log">>,
  // keyed by alias_code: the demo provider adds the id
  NoMismatch<Mismatches<CandidateIdAlias, "candidate_id_aliases", "id">>,
  NoMismatch<Mismatches<Unit, "units_summary">>,
  NoMismatch<Mismatches<Candidate, "candidates_summary">>,
  NoMismatch<Mismatches<CandidateNote, "candidate_notes">>,
  NoMismatch<Mismatches<Interview, "interviews">>,
  NoMismatch<Mismatches<InterviewSummary, "interviews_summary">>,
  NoMismatch<Mismatches<Vacancy, "vacancies">>,
  NoMismatch<Mismatches<VacancySummary, "vacancies_summary">>,
  NoMismatch<Mismatches<Pipeline, "pipelines">>,
  NoMismatch<Mismatches<PipelineStage, "pipeline_stages">>,
  NoMismatch<Mismatches<RecommendationLetter, "recommendation_letters">>,
  // the demo provider keeps a password with the user
  NoMismatch<Mismatches<StaffMember, "staff", "password">>,
  NoMismatch<Mismatches<Submission, "submissions">>,
  NoMismatch<Mismatches<Tag, "tags">>,
  NoMismatch<Mismatches<Task, "tasks">>,
  NoMismatch<Mismatches<UnitContactPoint, "unit_contact_points">>,
];
