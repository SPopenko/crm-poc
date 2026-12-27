import { isDeclinedKind, isRecommendedKind } from "../../pipelines/stageKinds";
import type { DataProvider, Identifier, RaRecord } from "ra-core";
import fakeRestDataProvider from "ra-data-fakerest";

import type {
  Application,
  Unit,
  Candidate,
  Interview,
  Vacancy,
  PipelineStage,
  RecommendationLetter,
  StaffMember,
  StageKind,
  UnitContactPoint,
} from "../../types";
import { withSupabaseFilterAdapter } from "./internal/supabaseAdapter";

/**
 * Emulates the recruiting database views for the FakeRest provider, the way
 * Postgres computes them (supabase/schemas/03_views.sql): vacancies_summary,
 * applications_summary, interviews_summary, recommendation_letters_summary,
 * submissions, plus the computed columns candidates_summary and units_summary gained (active_applications,
 * nb_open_vacancies). Rows are rebuilt from the base tables on every read, then the
 * read itself (filters, sort, pagination) runs on an in-memory FakeRest
 * provider holding them, so filter syntax behaves like every other resource.
 */

const VIEW_RESOURCES = [
  "vacancies_summary",
  "applications_summary",
  "submissions",
  "interviews_summary",
  "recommendation_letters_summary",
  "pipeline_stage_counts",
  "candidate_skills",
] as const;

type ViewResource = (typeof VIEW_RESOURCES)[number];

/** Base resources whose reads gain computed columns */
const AUGMENTED_RESOURCES = [
  "candidates",
  "candidates_summary",
  "units",
  "units_summary",
] as const;

type AugmentedResource = (typeof AUGMENTED_RESOURCES)[number];

const isView = (resource: string): resource is ViewResource =>
  (VIEW_RESOURCES as readonly string[]).includes(resource);

const isAugmented = (resource: string): resource is AugmentedResource =>
  (AUGMENTED_RESOURCES as readonly string[]).includes(resource);

const MAX_ROWS = Number.MAX_SAFE_INTEGER;

const getAll = async <T extends RaRecord>(
  dataProvider: DataProvider,
  resource: string,
): Promise<T[]> => {
  const { data } = await dataProvider.getList<T>(resource, {
    filter: {},
    pagination: { page: 1, perPage: MAX_ROWS },
    sort: { field: "id", order: "ASC" },
  });
  return data;
};

const byId = <T extends RaRecord>(rows: T[]) =>
  new Map<string, T>(rows.map((row) => [String(row.id), row]));

const fullName = (
  person: { first_name?: string | null; last_name?: string | null } | undefined,
) =>
  person
    ? [person.first_name, person.last_name].filter(Boolean).join(" ") || null
    : null;

const DAY_MS = 24 * 60 * 60 * 1000;

const daysBetween = (from: string, to: Date) =>
  Math.floor((to.getTime() - new Date(from).getTime()) / DAY_MS);

interface Tables {
  vacancies: Vacancy[];
  applications: Application[];
  stages: Map<string, PipelineStage>;
  candidates: Map<string, Candidate>;
  units: Map<string, Unit>;
  staff: Map<string, StaffMember>;
  interviews: Interview[];
  contactPoints: Map<string, UnitContactPoint>;
}

const loadTables = async (dataProvider: DataProvider): Promise<Tables> => {
  const [
    vacancies,
    applications,
    stages,
    candidates,
    units,
    staff,
    interviews,
    contactPoints,
  ] = await Promise.all([
    getAll<Vacancy>(dataProvider, "vacancies"),
    getAll<Application>(dataProvider, "applications"),
    getAll<PipelineStage>(dataProvider, "pipeline_stages"),
    getAll<Candidate>(dataProvider, "candidates"),
    getAll<Unit>(dataProvider, "units"),
    getAll<StaffMember>(dataProvider, "staff"),
    getAll<Interview>(dataProvider, "interviews"),
    getAll<UnitContactPoint>(dataProvider, "unit_contact_points"),
  ]);
  return {
    vacancies,
    applications,
    stages: byId(stages),
    candidates: byId(candidates),
    units: byId(units),
    staff: byId(staff),
    interviews,
    contactPoints: byId(contactPoints),
  };
};

const stageKind = (tables: Tables, stageId: Identifier) =>
  tables.stages.get(String(stageId))?.kind;

const isActiveKind = (kind: StageKind | undefined) =>
  kind != null && !isRecommendedKind(kind) && !isDeclinedKind(kind);

export const computeVacanciesSummary = (tables: Tables, now = new Date()) =>
  tables.vacancies.map((vacancy) => {
    const vacancyApplications = tables.applications.filter(
      (application) => String(application.vacancy_id) === String(vacancy.id),
    );
    const stageCounts: Record<string, number> = {};
    for (const application of vacancyApplications) {
      if (!isDeclinedKind(stageKind(tables, application.stage_id))) {
        const key = String(application.stage_id);
        stageCounts[key] = (stageCounts[key] ?? 0) + 1;
      }
    }
    const unit = tables.units.get(String(vacancy.unit_id));
    const closedAt = vacancy.closed_at ? new Date(vacancy.closed_at) : now;
    return {
      ...vacancy,
      unit_name: unit?.name ?? null,
      recruiter_name:
        vacancy.staff_id != null
          ? fullName(tables.staff.get(String(vacancy.staff_id)))
          : null,
      decision_maker_name:
        vacancy.decision_maker_id != null
          ? (tables.contactPoints.get(String(vacancy.decision_maker_id))
              ?.name ?? null)
          : null,
      stage_counts: stageCounts,
      active_count: vacancyApplications.filter((application) =>
        isActiveKind(stageKind(tables, application.stage_id)),
      ).length,
      placed_count: vacancyApplications.filter((application) =>
        isRecommendedKind(stageKind(tables, application.stage_id)),
      ).length,
      days_open: Math.max(0, daysBetween(vacancy.opened_at, closedAt)),
      skills_text: (vacancy.skills ?? []).join(" "),
    };
  });

export const computeApplicationsSummary = (
  tables: Tables,
  now = new Date(),
) => {
  const vacancies = byId(tables.vacancies);
  return tables.applications.flatMap((application) => {
    const candidate = tables.candidates.get(String(application.candidate_id));
    const vacancy = vacancies.get(String(application.vacancy_id));
    const stage = tables.stages.get(String(application.stage_id));
    // inner joins in the view
    if (!candidate || !vacancy || !stage) return [];
    const nextInterview = tables.interviews
      .filter(
        (interview) =>
          String(interview.application_id) === String(application.id) &&
          interview.status === "scheduled" &&
          new Date(interview.scheduled_at) >= now,
      )
      .map((interview) => interview.scheduled_at)
      .sort()[0];
    return [
      {
        ...application,
        first_name: candidate.first_name,
        last_name: candidate.last_name,
        avatar: candidate.avatar ?? null,
        title: candidate.title,
        location: candidate.location ?? null,
        civilian_job: candidate.civilian_job ?? null,
        city: candidate.city ?? null,
        vacancy_title: vacancy.title,
        vacancy_status: vacancy.status,
        unit_id: vacancy.unit_id,
        vacancy_staff_id: vacancy.staff_id ?? null,
        unit_name: tables.units.get(String(vacancy.unit_id))?.name ?? null,
        stage_name: stage.name,
        stage_kind: stage.kind,
        stage_position: stage.position,
        days_in_stage: Math.max(
          0,
          daysBetween(application.stage_entered_at, now),
        ),
        next_interview_at: nextInterview ?? null,
      },
    ];
  });
};

export const computeSubmissions = (tables: Tables) => {
  const vacancies = byId(tables.vacancies);
  return tables.applications.flatMap((application) => {
    if (!application.submitted_at) return [];
    const candidate = tables.candidates.get(String(application.candidate_id));
    const vacancy = vacancies.get(String(application.vacancy_id));
    const stage = tables.stages.get(String(application.stage_id));
    if (!candidate || !vacancy || !stage) return [];
    return [
      {
        id: application.id,
        vacancy_id: application.vacancy_id,
        candidate_id: application.candidate_id,
        stage_id: application.stage_id,
        submitted_at: application.submitted_at,
        submitted_by: application.submitted_by ?? null,
        rejection_reason: application.rejection_reason ?? null,
        rejected_at: application.rejected_at ?? null,
        first_name: candidate.first_name,
        last_name: candidate.last_name,
        avatar: candidate.avatar ?? null,
        vacancy_title: vacancy.title,
        unit_id: vacancy.unit_id,
        unit_name: tables.units.get(String(vacancy.unit_id))?.name ?? null,
        submitted_by_name:
          application.submitted_by != null
            ? fullName(tables.staff.get(String(application.submitted_by)))
            : null,
        stage_name: stage.name,
        stage_kind: stage.kind,
      },
    ];
  });
};

export const computeInterviewsSummary = (tables: Tables) => {
  const applications = byId(tables.applications);
  const vacancies = byId(tables.vacancies);
  return tables.interviews.flatMap((interview) => {
    const application = applications.get(String(interview.application_id));
    const candidate = tables.candidates.get(String(application?.candidate_id));
    const vacancy = vacancies.get(String(application?.vacancy_id));
    const stage = tables.stages.get(String(application?.stage_id));
    if (!application || !candidate || !vacancy || !stage) return [];
    return [
      {
        ...interview,
        vacancy_id: application.vacancy_id,
        candidate_id: application.candidate_id,
        vacancy_staff_id: vacancy.staff_id ?? null,
        first_name: candidate.first_name,
        last_name: candidate.last_name,
        vacancy_title: vacancy.title,
        unit_name: tables.units.get(String(vacancy.unit_id))?.name ?? null,
        stage_kind: stage.kind,
        vacancy_status: vacancy.status,
      },
    ];
  });
};

const computeLettersSummary = async (
  dataProvider: DataProvider,
  tables: Tables,
) => {
  const letters = await getAll<RecommendationLetter>(
    dataProvider,
    "recommendation_letters",
  );
  const applications = byId(tables.applications);
  const vacancies = byId(tables.vacancies);
  return letters.flatMap((letter) => {
    const application = applications.get(String(letter.application_id));
    const vacancy = vacancies.get(String(application?.vacancy_id));
    if (!vacancy) return [];
    return [
      {
        id: letter.id,
        application_id: letter.application_id,
        issued_at: letter.issued_at,
        vacancy_staff_id: vacancy.staff_id ?? null,
      },
    ];
  });
};

const computeStageCounts = (applications: Application[]) => {
  const counts = new Map<Identifier, number>();
  for (const { stage_id } of applications) {
    counts.set(stage_id, (counts.get(stage_id) ?? 0) + 1);
  }
  return [...counts].map(([id, nb]) => ({ id, nb }));
};

const computeCandidateSkills = async (dataProvider: DataProvider) => {
  const candidates = await getAll<Candidate>(dataProvider, "candidates");
  const counts = new Map<string, number>();
  for (const candidate of candidates) {
    for (const skill of candidate.skills ?? []) {
      if (typeof skill !== "string" || !skill) continue;
      counts.set(skill, (counts.get(skill) ?? 0) + 1);
    }
  }
  return [...counts]
    .sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b))
    .map(([id, nb], position) => ({ id, nb, rank: position + 1 }));
};

const computeView = async (
  dataProvider: DataProvider,
  resource: ViewResource,
): Promise<RaRecord[]> => {
  const tables = await loadTables(dataProvider);
  switch (resource) {
    case "vacancies_summary":
      return computeVacanciesSummary(tables);
    case "applications_summary":
      return computeApplicationsSummary(tables);
    case "submissions":
      return computeSubmissions(tables);
    case "interviews_summary":
      return computeInterviewsSummary(tables);
    case "recommendation_letters_summary":
      return computeLettersSummary(dataProvider, tables);
    case "pipeline_stage_counts":
      return computeStageCounts(tables.applications);
    case "candidate_skills":
      return computeCandidateSkills(dataProvider);
  }
};

const augmentRows = async (
  dataProvider: DataProvider,
  resource: AugmentedResource,
): Promise<RaRecord[]> => {
  if (resource === "candidates" || resource === "candidates_summary") {
    const [candidates, applications, stages] = await Promise.all([
      getAll<Candidate>(dataProvider, "candidates"),
      getAll<Application>(dataProvider, "applications"),
      getAll<PipelineStage>(dataProvider, "pipeline_stages"),
    ]);
    const kinds = new Map(
      stages.map((stage) => [String(stage.id), stage.kind]),
    );
    const activeByCandidate = new Map<string, number>();
    for (const application of applications) {
      if (isActiveKind(kinds.get(String(application.stage_id)))) {
        const key = String(application.candidate_id);
        activeByCandidate.set(key, (activeByCandidate.get(key) ?? 0) + 1);
      }
    }
    return candidates.map((candidate) => ({
      ...candidate,
      // always a string: FakeRest text filters match a null field
      location_text: [candidate.city, candidate.location]
        .filter(Boolean)
        .join(" "),
      active_applications: activeByCandidate.get(String(candidate.id)) ?? 0,
    }));
  }
  const [units, vacancies, contactPoints] = await Promise.all([
    getAll<Unit>(dataProvider, "units"),
    getAll<Vacancy>(dataProvider, "vacancies"),
    getAll<UnitContactPoint>(dataProvider, "unit_contact_points"),
  ]);
  const contactPointsByUnit = new Map<string, number>();
  for (const point of contactPoints) {
    const key = String(point.unit_id);
    contactPointsByUnit.set(key, (contactPointsByUnit.get(key) ?? 0) + 1);
  }
  const openVacanciesByUnit = new Map<string, number>();
  for (const vacancy of vacancies) {
    if (vacancy.status === "active") {
      const key = String(vacancy.unit_id);
      openVacanciesByUnit.set(key, (openVacanciesByUnit.get(key) ?? 0) + 1);
    }
  }
  const recruitersByUnit = new Map<string, Set<Identifier>>();
  const unassignedByUnit = new Map<string, number>();
  for (const vacancy of vacancies) {
    if (vacancy.status !== "active") continue;
    const key = String(vacancy.unit_id);
    if (vacancy.staff_id == null) {
      unassignedByUnit.set(key, (unassignedByUnit.get(key) ?? 0) + 1);
    } else {
      recruitersByUnit.set(
        key,
        new Set(recruitersByUnit.get(key)).add(vacancy.staff_id),
      );
    }
  }
  return units.map((unit) => ({
    ...unit,
    open_recruiter_ids: [...(recruitersByUnit.get(String(unit.id)) ?? [])],
    nb_unassigned_open_vacancies: unassignedByUnit.get(String(unit.id)) ?? 0,
    nb_open_vacancies: openVacanciesByUnit.get(String(unit.id)) ?? 0,
    nb_contact_points: contactPointsByUnit.get(String(unit.id)) ?? 0,
  }));
};

/** An in-memory provider over computed rows, reading with PostgREST filter syntax */
const memoryProvider = (resource: string, rows: RaRecord[]) => {
  const base = resource.replace(/_summary$/, "");
  return withSupabaseFilterAdapter(
    fakeRestDataProvider({ [resource]: rows, [base]: rows }, false, 0),
  );
};

/**
 * Wraps the FakeRest provider (already adapted to PostgREST filters) so reads
 * of the recruiting views return computed rows. Writes are untouched: views
 * are read-only, and the augmented resources are written as base tables.
 */
export const withRecruitingViews = <T extends DataProvider>(
  dataProvider: T,
): T => {
  const rowsFor = async (resource: string) =>
    isView(resource)
      ? computeView(dataProvider, resource)
      : augmentRows(dataProvider, resource as AugmentedResource);
  const handles = (resource: string) =>
    isView(resource) || isAugmented(resource);

  return {
    ...dataProvider,
    async getList(resource, params) {
      if (!handles(resource)) return dataProvider.getList(resource, params);
      return memoryProvider(resource, await rowsFor(resource)).getList(
        resource,
        params,
      );
    },
    async getOne(resource, params) {
      if (!handles(resource)) return dataProvider.getOne(resource, params);
      return memoryProvider(resource, await rowsFor(resource)).getOne(
        resource,
        params,
      );
    },
    async getMany(resource, params) {
      if (!handles(resource)) return dataProvider.getMany(resource, params);
      const rows = await rowsFor(resource);
      const ids = new Set(params.ids.map(String));
      // like PostgREST, ignore unknown ids
      return { data: rows.filter((row) => ids.has(String(row.id))) };
    },
    async getManyReference(resource, params) {
      if (!handles(resource))
        return dataProvider.getManyReference(resource, params);
      return memoryProvider(resource, await rowsFor(resource)).getManyReference(
        resource,
        params,
      );
    },
  };
};
