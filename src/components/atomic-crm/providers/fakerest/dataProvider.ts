import {
  withLifecycleCallbacks,
  type CreateParams,
  type DataProvider,
  type Identifier,
  type ResourceCallbacks,
  type UpdateParams,
} from "ra-core";
import fakeRestDataProvider from "ra-data-fakerest";

import type {
  Unit,
  Candidate,
  CandidateNote,
  StaffMember,
  StaffFormData,
  SearchResourceName,
  SearchResult,
  SignUpData,
  Tag,
  Task,
} from "../../types";
import type { ConfigurationContextValue } from "../../root/ConfigurationContext";
import { getActivityLog } from "../commons/activity";
import { getUnitAvatar } from "../commons/getUnitAvatar";
import { mergeCandidates } from "../commons/mergeCandidates";
import { sharesIdentifier } from "../../../../../supabase/functions/_shared/samePerson";
import { createRecruitingMethods } from "./recruitingMethods";
import { createRetentionPurge } from "./retentionPurge";
import { getSearchResults } from "./search";
import type { CrmDataProvider } from "../types";
import {
  authProvider as defaultAuthProvider,
  USER_STORAGE_KEY,
} from "./authProvider";
import generateData from "./dataGenerator";
import type { Db } from "./dataGenerator/types";
import { withSupabaseFilterAdapter } from "./internal/supabaseAdapter";
import { withRecruitingViews } from "./views";
import { withCandidateSearch } from "../commons/candidateSearch";
import { createFoundationRules } from "./foundationRules";

const TASK_MARKED_AS_DONE = "TASK_MARKED_AS_DONE";
const TASK_MARKED_AS_UNDONE = "TASK_MARKED_AS_UNDONE";
const TASK_DONE_NOT_CHANGED = "TASK_DONE_NOT_CHANGED";

const processUnitLogo = async (params: any) => {
  let logo = params.data.logo;
  if (params.data.logo === undefined) return params;

  if (typeof logo !== "object" || logo === null || !logo.src) {
    logo = await getUnitAvatar(params.data);
  } else if (logo.rawFile instanceof File) {
    const base64Logo = await convertFileToBase64(logo);
    logo = { src: base64Logo, title: logo.title };
  }

  return {
    ...params,
    data: {
      ...params.data,
      logo,
    },
  };
};

async function fetchAndUpdateUnitData(
  params: UpdateParams<Candidate>,
  dataProvider: DataProvider,
): Promise<UpdateParams<Candidate>>;

async function fetchAndUpdateUnitData(
  params: CreateParams<Candidate>,
  dataProvider: DataProvider,
): Promise<CreateParams<Candidate>>;

async function fetchAndUpdateUnitData(
  params: CreateParams<Candidate> | UpdateParams<Candidate>,
  dataProvider: DataProvider,
): Promise<CreateParams<Candidate> | UpdateParams<Candidate>> {
  const { data } = params;
  const newData = { ...data };

  if (!newData.unit_id) {
    return params;
  }

  const { data: unit } = await dataProvider.getOne("units", {
    id: newData.unit_id,
  });

  if (!unit) {
    return params;
  }

  newData.unit_name = unit.name;
  return { ...params, data: newData };
}

export interface CreateFakeRestDataProviderOptions {
  db?: Db;
  latency?: number;
  authProvider?: Pick<typeof defaultAuthProvider, "getIdentity">;
  silent?: boolean;
}

const processConfigLogo = async (logo: any): Promise<string> => {
  if (typeof logo === "string") return logo;
  if (logo?.rawFile instanceof File) {
    return (await convertFileToBase64(logo)) as string;
  }
  return logo?.src ?? "";
};

const preserveAttachmentMimeType = <
  NoteType extends { attachments?: Array<{ rawFile?: File; type?: string }> },
>(
  note: NoteType,
): NoteType => ({
  ...note,
  attachments: (note.attachments ?? []).map((attachment) => ({
    ...attachment,
    type: attachment.type ?? attachment.rawFile?.type,
  })),
});

/**
 * The views emulation reads the recruiting collections on every candidate and
 * unit query, so a partial database (tests, older demo data) gets them empty.
 */
const RECRUITING_COLLECTIONS = [
  "pipelines",
  "pipeline_stages",
  "vacancies",
  "applications",
  "application_stage_changes",
  "interviews",
  "unit_contact_points",
  "recommendation_letters",
  "audit_log",
  "candidate_id_aliases",
] as const;

const withRecruitingCollections = (db: Db): Db => ({
  ...Object.fromEntries(RECRUITING_COLLECTIONS.map((name) => [name, []])),
  ...db,
});

export const createDataProvider = ({
  db = generateData(),
  latency = 300,
  authProvider,
  silent = false,
}: CreateFakeRestDataProviderOptions = {}): CrmDataProvider => {
  const baseDataProvider = fakeRestDataProvider(
    withRecruitingCollections(db),
    !silent,
    latency,
  );
  let taskUpdateType = TASK_DONE_NOT_CHANGED;
  let unitsToUpdate:
    { increment?: Identifier; decrement?: Identifier } | undefined = undefined;
  const getIdentity = async () =>
    authProvider?.getIdentity?.() ?? defaultAuthProvider.getIdentity?.();
  /** Same rule as the merge_candidates edge function */
  const assertCanMerge = async (
    loserId: Identifier,
    winnerId: Identifier,
    staffId?: Identifier,
  ) => {
    if (staffId == null) return;
    const { data } = await baseDataProvider
      .getOne("staff", { id: staffId })
      .catch(() => ({ data: undefined }));
    if (!data || data.administrator === true) return;
    const [{ data: loser }, { data: winner }] = await Promise.all(
      [loserId, winnerId].map((id) =>
        baseDataProvider.getOne<Candidate>("candidates", { id }),
      ),
    );
    if (!sharesIdentifier(loser, winner)) {
      throw new Error(
        "Only an administrator can merge records that do not share a document number, phone or email",
      );
    }
  };

  const updateUnit = async (
    unitId: Identifier,
    updateFn: (unit: Unit) => Partial<Unit>,
  ) => {
    const { data: unit } = await dataProvider.getOne<Unit>("units", {
      id: unitId,
    });

    return await dataProvider.update("units", {
      id: unitId,
      data: {
        ...updateFn(unit),
      },
      previousData: unit,
    });
  };

  const foundationRules = createFoundationRules({
    dataProvider: withSupabaseFilterAdapter(baseDataProvider),
    getCurrentStaffId: async () => (await getIdentity())?.id,
  });

  const recruitingMethods = createRecruitingMethods({
    dataProvider: withSupabaseFilterAdapter(baseDataProvider),
    assertCanWorkVacancy: foundationRules.assertCanWorkVacancy,
    // same rule as the replace_pipeline_stage database function
    assertAdministrator: async () => {
      const id = (await getIdentity())?.id;
      if (id == null) return;
      const { data } = await baseDataProvider
        .getOne("staff", { id })
        .catch(() => ({ data: undefined }));
      if (data && data.administrator !== true) {
        throw new Error("Only an administrator can replace a stage");
      }
    },
    getCurrentStaffId: async () => (await getIdentity())?.id,
  });

  const dataProviderWithCustomMethod: CrmDataProvider = {
    ...baseDataProvider,
    ...recruitingMethods,
    purgeExpiredPersonalData: createRetentionPurge(baseDataProvider),
    async getMany(resource: string, params: any) {
      if (resource === "tags" || resource === "candidates") {
        // like PostgREST, ignore unknown ids (a deleted tag may still be in cached candidates,
        // a deleted candidate in the recently viewed candidates)
        const { data } = await baseDataProvider.getList(resource, {
          filter: { id_eq_any: params.ids },
          pagination: { page: 1, perPage: params.ids.length },
          sort: { field: "id", order: "ASC" },
        });
        return { data };
      }
      return baseDataProvider.getMany(resource, params);
    },
    async getList(resource: string, params: any) {
      if (resource === "activity_log") {
        const { filter = {}, pagination } = params;
        const all = await getActivityLog(
          withSupabaseFilterAdapter(baseDataProvider),
          filter.unit_id,
          filter.staff_id,
        );
        const { page, perPage } = pagination;
        const start = (page - 1) * perPage;
        return { data: all.slice(start, start + perPage), total: all.length };
      }
      return baseDataProvider.getList(resource, params);
    },
    signUp: async ({
      email,
      password,
      first_name,
      last_name,
    }: SignUpData): Promise<{
      id: string;
      email: string;
      password: string;
    }> => {
      const user = await baseDataProvider.create("staff", {
        data: {
          email,
          first_name,
          last_name,
        },
      });

      return {
        ...user.data,
        password,
      };
    },
    staffCreate: async ({ ...data }: StaffFormData): Promise<StaffMember> => {
      const response = await dataProvider.create("staff", {
        data: {
          ...data,
          password: "new_password",
        },
      });

      return response.data;
    },
    staffUpdate: async (
      id: Identifier,
      data: Partial<Omit<StaffFormData, "password">>,
    ): Promise<StaffMember> => {
      const { data: previousData } = await dataProvider.getOne<StaffMember>(
        "staff",
        {
          id,
        },
      );

      if (!previousData) {
        throw new Error("User not found");
      }

      const { data: staffMember } = await dataProvider.update<StaffMember>(
        "staff",
        {
          id,
          data,
          previousData,
        },
      );
      return { ...staffMember, user_id: staffMember.id.toString() };
    },
    isInitialized: async (): Promise<boolean> => {
      const staff = await dataProvider.getList<StaffMember>("staff", {
        filter: {},
        pagination: { page: 1, perPage: 1 },
        sort: { field: "id", order: "ASC" },
      });
      if (staff.data.length === 0) {
        return false;
      }
      return true;
    },
    updatePassword: async (id: Identifier): Promise<true> => {
      const currentUser = await getIdentity();
      if (!currentUser) {
        throw new Error("User not found");
      }
      const { data: previousData } = await dataProvider.getOne<StaffMember>(
        "staff",
        {
          id: currentUser.id,
        },
      );

      if (!previousData) {
        throw new Error("User not found");
      }

      await dataProvider.update("staff", {
        id,
        data: {
          password: "demo_newPassword",
        },
        previousData,
      });

      return true;
    },
    globalSearch: async (
      query: string,
      resources: readonly SearchResourceName[],
      maxResults: number,
    ): Promise<SearchResult[]> => {
      return getSearchResults(
        withSupabaseFilterAdapter(baseDataProvider),
        query,
        resources,
        maxResults,
      );
    },
    mergeCandidates: async (sourceId: Identifier, targetId: Identifier) => {
      const staffId = (await getIdentity())?.id;
      await assertCanMerge(sourceId, targetId, staffId);
      return mergeCandidates(sourceId, targetId, baseDataProvider, staffId);
    },
    getConfiguration: async (): Promise<ConfigurationContextValue> => {
      const { data } = await baseDataProvider.getOne("configuration", {
        id: 1,
      });
      return (data?.config as ConfigurationContextValue) ?? {};
    },
    updateConfiguration: async (
      config: ConfigurationContextValue,
    ): Promise<ConfigurationContextValue> => {
      const { data: prev } = await baseDataProvider.getOne("configuration", {
        id: 1,
      });
      await baseDataProvider.update("configuration", {
        id: 1,
        data: { config },
        previousData: prev,
      });
      return config;
    },
  };

  const dataProvider = withLifecycleCallbacks(
    withRecruitingViews(
      withSupabaseFilterAdapter(dataProviderWithCustomMethod),
    ),
    [
      {
        resource: "configuration",
        beforeUpdate: async (params) => {
          const config = params.data.config;
          if (config) {
            config.lightModeLogo = await processConfigLogo(
              config.lightModeLogo,
            );
            config.darkModeLogo = await processConfigLogo(config.darkModeLogo);
          }
          return params;
        },
      },
      {
        resource: "staff",
        beforeCreate: async (params) => {
          const { data } = params;
          // If administrator role is not set, we simply set it to false
          if (data.administrator == null) {
            data.administrator = false;
          }
          return params;
        },
        afterSave: async (data) => {
          // Since the current user is stored in localStorage in fakerest authProvider
          // we need to update it to keep information up to date in the UI
          const currentUser = await getIdentity();
          if (currentUser?.id === data.id) {
            localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data));
          }
          return data;
        },
        beforeDelete: async (params) => {
          if (params.meta?.identity?.id == null) {
            throw new Error("Identity MUST be set in meta");
          }

          const newStaffMemberId = params.meta.identity.id as Identifier;

          const [units, candidates, candidateNotes, vacancies] =
            await Promise.all([
              dataProvider.getList("units", {
                filter: { staff_id: params.id },
                pagination: {
                  page: 1,
                  perPage: 10_000,
                },
                sort: { field: "id", order: "ASC" },
              }),
              dataProvider.getList("candidates", {
                filter: { staff_id: params.id },
                pagination: {
                  page: 1,
                  perPage: 10_000,
                },
                sort: { field: "id", order: "ASC" },
              }),
              dataProvider.getList("candidate_notes", {
                filter: { staff_id: params.id },
                pagination: {
                  page: 1,
                  perPage: 10_000,
                },
                sort: { field: "id", order: "ASC" },
              }),
              dataProvider.getList("vacancies", {
                filter: { staff_id: params.id },
                pagination: {
                  page: 1,
                  perPage: 10_000,
                },
                sort: { field: "id", order: "ASC" },
              }),
            ]);

          await Promise.all([
            dataProvider.updateMany("units", {
              ids: units.data.map((unit) => unit.id),
              data: {
                staff_id: newStaffMemberId,
              },
            }),
            dataProvider.updateMany("candidates", {
              ids: candidates.data.map((unit) => unit.id),
              data: {
                staff_id: newStaffMemberId,
              },
            }),
            dataProvider.updateMany("candidate_notes", {
              ids: candidateNotes.data.map((unit) => unit.id),
              data: {
                staff_id: newStaffMemberId,
              },
            }),
            dataProvider.updateMany("vacancies", {
              ids: vacancies.data.map((vacancy) => vacancy.id),
              data: {
                staff_id: newStaffMemberId,
              },
            }),
          ]);

          return params;
        },
      } satisfies ResourceCallbacks<StaffMember>,
      {
        resource: "candidates",
        beforeCreate: async (createParams, dataProvider) => {
          const params = {
            ...createParams,
            data: {
              ...createParams.data,
              first_seen:
                createParams.data.first_seen ?? new Date().toISOString(),
              last_seen:
                createParams.data.last_seen ?? new Date().toISOString(),
            },
          };
          return fetchAndUpdateUnitData(params, dataProvider);
        },
        afterCreate: async (result) => {
          if (result.data.unit_id != null) {
            await updateUnit(result.data.unit_id, (unit) => ({
              nb_candidates: (unit.nb_candidates ?? 0) + 1,
            }));
          }

          return result;
        },
        beforeUpdate: async (params) => {
          if (params.data.unit_id != params.previousData.unit_id) {
            unitsToUpdate = {};
            if (params.data.unit_id != null) {
              unitsToUpdate.increment = params.data.unit_id;
            }
            if (params.previousData.unit_id != null) {
              unitsToUpdate.decrement = params.previousData.unit_id;
            }
          }

          return fetchAndUpdateUnitData(params, dataProvider);
        },
        afterUpdate: async (result) => {
          if (unitsToUpdate != null) {
            if (unitsToUpdate.increment) {
              await updateUnit(unitsToUpdate.increment, (unit) => ({
                nb_candidates: (unit.nb_candidates ?? 0) + 1,
              }));
            }
            if (unitsToUpdate.decrement) {
              await updateUnit(unitsToUpdate.decrement, (unit) => ({
                nb_candidates: (unit.nb_candidates ?? 0) - 1,
              }));
            }
            unitsToUpdate = undefined;
          }

          return result;
        },
        afterDelete: async (result) => {
          if (result.data.unit_id != null) {
            await updateUnit(result.data.unit_id, (unit) => ({
              nb_candidates: (unit.nb_candidates ?? 1) - 1,
            }));
          }

          return result;
        },
      } satisfies ResourceCallbacks<Candidate>,
      {
        resource: "tasks",
        beforeCreate: async (params) => ({
          ...params,
          data: { ...params.data, created_at: new Date().toISOString() },
        }),
        afterCreate: async (result, dataProvider) => {
          // update the task count in the related candidate
          const { candidate_id } = result.data;
          const { data: candidate } = await dataProvider.getOne("candidates", {
            id: candidate_id,
          });
          await dataProvider.update("candidates", {
            id: candidate_id,
            data: {
              nb_tasks: (candidate.nb_tasks ?? 0) + 1,
            },
            previousData: candidate,
          });
          return result;
        },
        beforeUpdate: async (params) => {
          const { data, previousData } = params;
          if (previousData.done_date !== data.done_date) {
            taskUpdateType = data.done_date
              ? TASK_MARKED_AS_DONE
              : TASK_MARKED_AS_UNDONE;
          } else {
            taskUpdateType = TASK_DONE_NOT_CHANGED;
          }
          return params;
        },
        afterUpdate: async (result, dataProvider) => {
          // update the candidate: if the task is done, decrement the nb tasks, otherwise increment it
          const { candidate_id } = result.data;
          const { data: candidate } = await dataProvider.getOne("candidates", {
            id: candidate_id,
          });
          if (taskUpdateType !== TASK_DONE_NOT_CHANGED) {
            await dataProvider.update("candidates", {
              id: candidate_id,
              data: {
                nb_tasks:
                  taskUpdateType === TASK_MARKED_AS_DONE
                    ? (candidate.nb_tasks ?? 0) - 1
                    : (candidate.nb_tasks ?? 0) + 1,
              },
              previousData: candidate,
            });
          }
          return result;
        },
        afterDelete: async (result, dataProvider) => {
          // update the task count in the related candidate
          const { candidate_id } = result.data;
          if (result.data.done_date) {
            // if the task is done, we don't need to update the candidate's nb of active tasks
            return result;
          }
          const { data: candidate } = await dataProvider.getOne("candidates", {
            id: candidate_id,
          });
          await dataProvider.update("candidates", {
            id: candidate_id,
            data: {
              nb_tasks: (candidate.nb_tasks ?? 0) - 1,
            },
            previousData: candidate,
          });
          return result;
        },
      } satisfies ResourceCallbacks<Task>,
      {
        resource: "units",
        beforeCreate: async (params) => {
          const createParams = await processUnitLogo(params);

          return {
            ...createParams,
            data: {
              ...createParams.data,
              created_at: new Date().toISOString(),
            },
          };
        },
        beforeUpdate: async (params) => {
          return await processUnitLogo(params);
        },
        afterUpdate: async (result, dataProvider) => {
          // get all candidates of the unit and for each candidate, update the unit_name
          const { id, name } = result.data;
          const { data: candidates } = await dataProvider.getList(
            "candidates",
            {
              filter: { unit_id: id },
              pagination: { page: 1, perPage: 1000 },
              sort: { field: "id", order: "ASC" },
            },
          );

          const candidateIds = candidates.map((candidate) => candidate.id);
          await dataProvider.updateMany("candidates", {
            ids: candidateIds,
            data: { unit_name: name },
          });
          return result;
        },
      } satisfies ResourceCallbacks<Unit>,
      {
        resource: "tags",
        afterDelete: async (result, dataProvider) => {
          // remove the deleted tag from all candidates, like the on_tag_deleted DB trigger
          const tagId = result.data.id;
          const { data: candidates } = await dataProvider.getList<Candidate>(
            "candidates",
            {
              filter: { "tags@cs": `{${tagId}}` },
              pagination: { page: 1, perPage: 10_000 },
              sort: { field: "id", order: "ASC" },
            },
          );
          await Promise.all(
            candidates.map((candidate) =>
              dataProvider.update("candidates", {
                id: candidate.id,
                data: { tags: candidate.tags.filter((id) => id !== tagId) },
                previousData: candidate,
              }),
            ),
          );
          return result;
        },
      } satisfies ResourceCallbacks<Tag>,
      {
        resource: "candidate_notes",
        beforeSave: async (params) => preserveAttachmentMimeType(params),
      } satisfies ResourceCallbacks<CandidateNote>,
      ...foundationRules.callbacks,
    ],
  ) as CrmDataProvider;

  return withCandidateSearch(dataProvider as CrmDataProvider);
};

export const dataProvider = createDataProvider();

/**
 * Convert a `File` object returned by the upload input into a base 64 string.
 * That's not the most optimized way to store images in production, but it's
 * enough to illustrate the idea of dataprovider decoration.
 */
const convertFileToBase64 = (file: { rawFile: Blob }): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    // We know result is a string as we used readAsDataURL
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file.rawFile);
  });
