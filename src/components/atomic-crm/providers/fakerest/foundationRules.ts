import type { DataProvider, Identifier, ResourceCallbacks } from "ra-core";

import type {
  Application,
  AuditEntity,
  AuditLogEntry,
  CandidateIdAlias,
  Candidate,
  Interview,
  RecommendationLetter,
  Vacancy,
  StaffMember,
} from "../../types";
import { issueNextCandidateId } from "../commons/candidateId";
import {
  canUpdateVacancy,
  canWorkVacancy,
  VacancyOwnershipError,
  type Recruiter,
} from "../commons/vacancyRules";
import { createInterviewRules } from "./interviewRules";

/**
 * The wave 0 database rules of the v1.1 foundation, for the FakeRest provider:
 * what the Postgres triggers and RLS policies do in Supabase (permanent
 * candidate IDs, the append-only audit log, vacancy ownership).
 */

const MAX_ROWS = 10_000;

/** Fields that change without being an edit worth logging (see handle_audit_log) */
const UNAUDITED_FIELDS = new Set(["fts", "last_seen", "candidate_code"]);

const isEmpty = (value: unknown) =>
  value == null || (Array.isArray(value) && value.length === 0);

const sameValue = (a: unknown, b: unknown) =>
  isEmpty(a) && isEmpty(b) ? true : JSON.stringify(a) === JSON.stringify(b);

export interface FoundationRulesDependencies {
  /** The base provider: no lifecycle callbacks, so the rules never recurse */
  dataProvider: DataProvider;
  getCurrentStaffId: () => Promise<Identifier | undefined>;
  now?: () => Date;
}

export const createFoundationRules = ({
  dataProvider,
  getCurrentStaffId,
  now = () => new Date(),
}: FoundationRulesDependencies) => {
  const interviewRules = createInterviewRules({ dataProvider, now });

  const getAll = async <T extends { id: Identifier }>(resource: string) =>
    (
      await dataProvider.getList<T>(resource, {
        filter: {},
        pagination: { page: 1, perPage: MAX_ROWS },
        sort: { field: "id", order: "ASC" },
      })
    ).data;

  const getRecruiter = async (): Promise<Recruiter | undefined> => {
    const id = await getCurrentStaffId();
    if (id == null) return undefined;
    const { data } = await dataProvider
      .getOne<StaffMember>("staff", { id })
      .catch(() => ({ data: undefined }));
    // no signed-in staffMember (tests, a bare database): nothing to enforce
    return data
      ? { id, administrator: data.administrator === true }
      : undefined;
  };

  const assertCanWorkVacancy = async (vacancyId: Identifier) => {
    const recruiter = await getRecruiter();
    if (!recruiter) return;
    const { data: vacancy } = await dataProvider.getOne<Vacancy>("vacancies", {
      id: vacancyId,
    });
    if (!canWorkVacancy(vacancy, recruiter)) throw new VacancyOwnershipError();
  };

  const assertCanWorkApplication = async (applicationId: Identifier) => {
    const { data } = await dataProvider.getOne<Application>("applications", {
      id: applicationId,
    });
    await assertCanWorkVacancy(data.vacancy_id);
  };

  const writeAudit = async (
    entity: AuditEntity,
    entityId: Identifier,
    previous: Record<string, unknown>,
    next: Record<string, unknown>,
  ) => {
    const staffId = (await getCurrentStaffId()) ?? null;
    const createdAt = now().toISOString();
    const changed = Object.keys(next).filter(
      (field) =>
        field in previous &&
        !UNAUDITED_FIELDS.has(field) &&
        !sameValue(previous[field], next[field]),
    );
    for (const field of changed) {
      await dataProvider.create<AuditLogEntry>("audit_log", {
        data: {
          entity,
          entity_id: entityId,
          action: field === "staff_id" ? "assign" : "update",
          field,
          old_value: previous[field] ?? null,
          new_value: next[field] ?? null,
          staff_id: staffId,
          created_at: createdAt,
        },
      });
    }
  };

  /** A deleted letter leaves its number behind, so it is never used again */
  const logDeletedLetter = async (id: Identifier) => {
    const { data } = await dataProvider.getOne<RecommendationLetter>(
      "recommendation_letters",
      { id },
    );
    // the references only: the demo purge does not clear audit rows
    const { application_id, candidate_id, vacancy_id, letter_number } = data;
    await dataProvider.create<AuditLogEntry>("audit_log", {
      data: {
        entity: "letter",
        entity_id: id,
        action: "delete",
        old_value: {
          id,
          application_id,
          candidate_id,
          vacancy_id,
          letter_number,
        },
        staff_id: (await getCurrentStaffId()) ?? null,
        created_at: now().toISOString(),
      },
    });
  };

  /** Candidate IDs already issued, merged-away ones included: never reused */
  const issueCandidateCode = async (citizenship: string | null | undefined) => {
    const [candidates, aliases] = await Promise.all([
      getAll<Candidate>("candidates"),
      getAll<CandidateIdAlias>("candidate_id_aliases"),
    ]);
    return issueNextCandidateId(citizenship, [
      ...candidates.map((candidate) => candidate.candidate_code),
      ...aliases.map((alias) => alias.alias_code),
    ]);
  };

  /** Lifecycle callbacks to append to the FakeRest provider's list */
  const callbacks: ResourceCallbacks<any>[] = [
    {
      resource: "candidates",
      beforeDelete: async (params) => {
        const recruiter = await getRecruiter();
        if (recruiter && !recruiter.administrator) {
          throw new Error("Only an administrator can delete a candidate");
        }
        return params;
      },
      beforeCreate: async (params) =>
        params.data.candidate_code
          ? params
          : {
              ...params,
              data: {
                ...params.data,
                candidate_code: await issueCandidateCode(
                  params.data.citizenship,
                ),
              },
            },
      // the ID is permanent: an edit, even of citizenship, never changes it
      beforeUpdate: async (params) => {
        const data = {
          ...params.data,
          candidate_code:
            params.previousData.candidate_code ?? params.data.candidate_code,
        };
        await writeAudit(
          "candidate",
          params.id,
          params.previousData as unknown as Record<string, unknown>,
          data as Record<string, unknown>,
        );
        return { ...params, data };
      },
    },
  ];
  callbacks.push(
    {
      resource: "recommendation_letters",
      beforeDelete: async (params) => {
        await logDeletedLetter(params.id);
        return params;
      },
      beforeDeleteMany: async (params) => {
        for (const id of params.ids) await logDeletedLetter(id);
        return params;
      },
    },
    {
      resource: "units",
      beforeDelete: async (params) => {
        const recruiter = await getRecruiter();
        if (recruiter && !recruiter.administrator) {
          throw new Error("Only an administrator can delete a unit");
        }
        return params;
      },
    },
    {
      resource: "vacancies",
      beforeDelete: async (params) => {
        await assertCanWorkVacancy(params.id);
        return params;
      },
      beforeUpdate: async (params) => {
        const recruiter = await getRecruiter();
        if (
          recruiter &&
          !canUpdateVacancy(
            params.previousData,
            { ...params.previousData, ...params.data },
            recruiter,
          )
        ) {
          throw new VacancyOwnershipError();
        }
        await writeAudit(
          "vacancy",
          params.id,
          params.previousData as unknown as Record<string, unknown>,
          { ...params.previousData, ...params.data } as Record<string, unknown>,
        );
        // the edit form can close a vacancy, not only the recruiting steps
        const { status = params.previousData.status } = params.data;
        if (params.previousData.status === "active" && status !== "active") {
          const applications = await getAll<Application>("applications");
          await interviewRules.cancelFutureInterviews(
            applications
              .filter((row) => String(row.vacancy_id) === String(params.id))
              .map((row) => row.id),
          );
        }
        return params;
      },
    },
    {
      resource: "application_stage_changes",
      beforeCreate: async (params) => {
        await assertCanWorkApplication(params.data.application_id);
        return params;
      },
    },
    {
      resource: "applications",
      beforeCreate: async (params) => {
        await assertCanWorkVacancy(params.data.vacancy_id);
        return params;
      },
      beforeDelete: async (params) => {
        const { data } = await dataProvider.getOne<Application>(
          "applications",
          { id: params.id },
        );
        await assertCanWorkVacancy(data.vacancy_id);
        return params;
      },
    },
    {
      resource: "interviews",
      beforeCreate: async (params) => {
        const application = await dataProvider.getOne<Application>(
          "applications",
          { id: params.data.application_id },
        );
        await assertCanWorkVacancy(application.data.vacancy_id);
        return params;
      },
      beforeUpdate: async (params) => {
        const application = await dataProvider.getOne<Application>(
          "applications",
          { id: (params.previousData as Interview).application_id },
        );
        await assertCanWorkVacancy(application.data.vacancy_id);
        const { data: stored } = await dataProvider.getOne<Interview>(
          "interviews",
          { id: params.id },
        );
        await interviewRules.followInterview(stored, {
          ...stored,
          ...params.data,
        });
        return params;
      },
    },
  );

  return {
    callbacks,
    assertCanWorkVacancy,
    issueCandidateCode,
  };
};
