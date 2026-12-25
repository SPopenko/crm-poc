import { isDeclinedKind, isRecommendedKind } from "../../pipelines/stageKinds";
import type { DataProvider, Identifier, RaRecord } from "ra-core";
import fakeRestDataProvider from "ra-data-fakerest";

import type {
  Application,
  Company,
  Contact,
  Interview,
  Job,
  PipelineStage,
  RecommendationLetter,
  Sale,
  StageKind,
  UnitContactPoint,
} from "../../types";
import { withSupabaseFilterAdapter } from "./internal/supabaseAdapter";

/**
 * Emulates the recruiting database views for the FakeRest provider, the way
 * Postgres computes them (supabase/schemas/03_views.sql): jobs_summary,
 * applications_summary, interviews_summary, recommendation_letters_summary,
 * submissions, plus the computed columns contacts_summary and companies_summary gained (active_applications,
 * nb_open_jobs). Rows are rebuilt from the base tables on every read, then the
 * read itself (filters, sort, pagination) runs on an in-memory FakeRest
 * provider holding them, so filter syntax behaves like every other resource.
 */

const VIEW_RESOURCES = [
  "jobs_summary",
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
  "contacts",
  "contacts_summary",
  "companies",
  "companies_summary",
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
  jobs: Job[];
  applications: Application[];
  stages: Map<string, PipelineStage>;
  contacts: Map<string, Contact>;
  companies: Map<string, Company>;
  sales: Map<string, Sale>;
  interviews: Interview[];
  contactPoints: Map<string, UnitContactPoint>;
}

const loadTables = async (dataProvider: DataProvider): Promise<Tables> => {
  const [
    jobs,
    applications,
    stages,
    contacts,
    companies,
    sales,
    interviews,
    contactPoints,
  ] = await Promise.all([
    getAll<Job>(dataProvider, "jobs"),
    getAll<Application>(dataProvider, "applications"),
    getAll<PipelineStage>(dataProvider, "pipeline_stages"),
    getAll<Contact>(dataProvider, "contacts"),
    getAll<Company>(dataProvider, "companies"),
    getAll<Sale>(dataProvider, "sales"),
    getAll<Interview>(dataProvider, "interviews"),
    getAll<UnitContactPoint>(dataProvider, "unit_contact_points"),
  ]);
  return {
    jobs,
    applications,
    stages: byId(stages),
    contacts: byId(contacts),
    companies: byId(companies),
    sales: byId(sales),
    interviews,
    contactPoints: byId(contactPoints),
  };
};

const stageKind = (tables: Tables, stageId: Identifier) =>
  tables.stages.get(String(stageId))?.kind;

const isActiveKind = (kind: StageKind | undefined) =>
  kind != null && !isRecommendedKind(kind) && !isDeclinedKind(kind);

export const computeJobsSummary = (tables: Tables, now = new Date()) =>
  tables.jobs.map((job) => {
    const jobApplications = tables.applications.filter(
      (application) => String(application.job_id) === String(job.id),
    );
    const stageCounts: Record<string, number> = {};
    for (const application of jobApplications) {
      if (!isDeclinedKind(stageKind(tables, application.stage_id))) {
        const key = String(application.stage_id);
        stageCounts[key] = (stageCounts[key] ?? 0) + 1;
      }
    }
    const company = tables.companies.get(String(job.company_id));
    const closedAt = job.closed_at ? new Date(job.closed_at) : now;
    return {
      ...job,
      company_name: company?.name ?? null,
      recruiter_name:
        job.sales_id != null
          ? fullName(tables.sales.get(String(job.sales_id)))
          : null,
      decision_maker_name:
        job.decision_maker_id != null
          ? (tables.contactPoints.get(String(job.decision_maker_id))?.name ??
            null)
          : null,
      stage_counts: stageCounts,
      active_count: jobApplications.filter((application) =>
        isActiveKind(stageKind(tables, application.stage_id)),
      ).length,
      placed_count: jobApplications.filter((application) =>
        isRecommendedKind(stageKind(tables, application.stage_id)),
      ).length,
      days_open: Math.max(0, daysBetween(job.opened_at, closedAt)),
      skills_text: (job.skills ?? []).join(" "),
    };
  });

export const computeApplicationsSummary = (
  tables: Tables,
  now = new Date(),
) => {
  const jobs = byId(tables.jobs);
  return tables.applications.flatMap((application) => {
    const contact = tables.contacts.get(String(application.contact_id));
    const job = jobs.get(String(application.job_id));
    const stage = tables.stages.get(String(application.stage_id));
    // inner joins in the view
    if (!contact || !job || !stage) return [];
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
        first_name: contact.first_name,
        last_name: contact.last_name,
        avatar: contact.avatar ?? null,
        title: contact.title,
        location: contact.location ?? null,
        civilian_job: contact.civilian_job ?? null,
        city: contact.city ?? null,
        job_title: job.title,
        job_status: job.status,
        company_id: job.company_id,
        job_sales_id: job.sales_id ?? null,
        company_name:
          tables.companies.get(String(job.company_id))?.name ?? null,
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
  const jobs = byId(tables.jobs);
  return tables.applications.flatMap((application) => {
    if (!application.submitted_at) return [];
    const contact = tables.contacts.get(String(application.contact_id));
    const job = jobs.get(String(application.job_id));
    const stage = tables.stages.get(String(application.stage_id));
    if (!contact || !job || !stage) return [];
    return [
      {
        id: application.id,
        job_id: application.job_id,
        contact_id: application.contact_id,
        stage_id: application.stage_id,
        submitted_at: application.submitted_at,
        submitted_by: application.submitted_by ?? null,
        rejection_reason: application.rejection_reason ?? null,
        rejected_at: application.rejected_at ?? null,
        first_name: contact.first_name,
        last_name: contact.last_name,
        avatar: contact.avatar ?? null,
        job_title: job.title,
        company_id: job.company_id,
        company_name:
          tables.companies.get(String(job.company_id))?.name ?? null,
        submitted_by_name:
          application.submitted_by != null
            ? fullName(tables.sales.get(String(application.submitted_by)))
            : null,
        stage_name: stage.name,
        stage_kind: stage.kind,
      },
    ];
  });
};

export const computeInterviewsSummary = (tables: Tables) => {
  const applications = byId(tables.applications);
  const jobs = byId(tables.jobs);
  return tables.interviews.flatMap((interview) => {
    const application = applications.get(String(interview.application_id));
    const contact = tables.contacts.get(String(application?.contact_id));
    const job = jobs.get(String(application?.job_id));
    if (!application || !contact || !job) return [];
    return [
      {
        ...interview,
        job_id: application.job_id,
        contact_id: application.contact_id,
        job_sales_id: job.sales_id ?? null,
        first_name: contact.first_name,
        last_name: contact.last_name,
        job_title: job.title,
        company_name:
          tables.companies.get(String(job.company_id))?.name ?? null,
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
  const jobs = byId(tables.jobs);
  return letters.flatMap((letter) => {
    const application = applications.get(String(letter.application_id));
    const job = jobs.get(String(application?.job_id));
    if (!job) return [];
    return [
      {
        id: letter.id,
        application_id: letter.application_id,
        issued_at: letter.issued_at,
        job_sales_id: job.sales_id ?? null,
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
  const contacts = await getAll<Contact>(dataProvider, "contacts");
  const counts = new Map<string, number>();
  for (const contact of contacts) {
    for (const skill of contact.skills ?? []) {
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
    case "jobs_summary":
      return computeJobsSummary(tables);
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
  if (resource === "contacts" || resource === "contacts_summary") {
    const [contacts, applications, stages] = await Promise.all([
      getAll<Contact>(dataProvider, "contacts"),
      getAll<Application>(dataProvider, "applications"),
      getAll<PipelineStage>(dataProvider, "pipeline_stages"),
    ]);
    const kinds = new Map(
      stages.map((stage) => [String(stage.id), stage.kind]),
    );
    const activeByContact = new Map<string, number>();
    for (const application of applications) {
      if (isActiveKind(kinds.get(String(application.stage_id)))) {
        const key = String(application.contact_id);
        activeByContact.set(key, (activeByContact.get(key) ?? 0) + 1);
      }
    }
    return contacts.map((contact) => ({
      ...contact,
      active_applications: activeByContact.get(String(contact.id)) ?? 0,
    }));
  }
  const [companies, jobs, contactPoints] = await Promise.all([
    getAll<Company>(dataProvider, "companies"),
    getAll<Job>(dataProvider, "jobs"),
    getAll<UnitContactPoint>(dataProvider, "unit_contact_points"),
  ]);
  const contactPointsByCompany = new Map<string, number>();
  for (const point of contactPoints) {
    const key = String(point.company_id);
    contactPointsByCompany.set(key, (contactPointsByCompany.get(key) ?? 0) + 1);
  }
  const openJobsByCompany = new Map<string, number>();
  for (const job of jobs) {
    if (job.status === "active") {
      const key = String(job.company_id);
      openJobsByCompany.set(key, (openJobsByCompany.get(key) ?? 0) + 1);
    }
  }
  const recruitersByCompany = new Map<string, Set<Identifier>>();
  const unassignedByCompany = new Map<string, number>();
  for (const job of jobs) {
    if (job.status !== "active") continue;
    const key = String(job.company_id);
    if (job.sales_id == null) {
      unassignedByCompany.set(key, (unassignedByCompany.get(key) ?? 0) + 1);
    } else {
      recruitersByCompany.set(
        key,
        new Set(recruitersByCompany.get(key)).add(job.sales_id),
      );
    }
  }
  return companies.map((company) => ({
    ...company,
    open_recruiter_ids: [
      ...(recruitersByCompany.get(String(company.id)) ?? []),
    ],
    nb_unassigned_open_jobs: unassignedByCompany.get(String(company.id)) ?? 0,
    nb_open_jobs: openJobsByCompany.get(String(company.id)) ?? 0,
    nb_contact_points: contactPointsByCompany.get(String(company.id)) ?? 0,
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
