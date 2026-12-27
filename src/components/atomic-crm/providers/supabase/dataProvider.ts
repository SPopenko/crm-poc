import type { PurgeResult } from "../commons/retention";
import { toStoredType } from "../../../../../supabase/functions/_shared/storageTypes";
import { supabaseDataProvider } from "ra-supabase-core";
import {
  HttpError,
  withLifecycleCallbacks,
  type DataProvider,
  type GetListParams,
  type Identifier,
  type ResourceCallbacks,
} from "ra-core";
import type {
  Candidate,
  CandidateNote,
  RAFile,
  StaffMember,
  StaffFormData,
  SearchResourceName,
  SearchResult,
  SignUpData,
} from "../../types";
import type { ConfigurationContextValue } from "../../root/ConfigurationContext";
import { ATTACHMENTS_BUCKET } from "../commons/attachments";
import { isSafeObjectName, safeExtension } from "./objectNames";
import { config } from "../../root/config";
import { clearStaffMemberCache, getIsInitialized } from "./authProvider";
import { withCandidateSearch } from "../commons/candidateSearch";
import { createRpcRecruitingMethods } from "./recruitingRpc";
import { toSafeFilter } from "./safeFilters";
import { toStoredFileUrls, withSignedFiles } from "./signedFiles";
import { getSupabaseClient } from "./supabase";

const getBaseDataProvider = () =>
  supabaseDataProvider({
    instanceUrl: config.supabaseUrl!,
    apiKey: config.supabasePublishableKey!,
    supabaseClient: getSupabaseClient(),
    sortOrder: "asc,desc.nullslast" as any,
  });

const processUnitLogo = async (params: any) => {
  const logo = params.data.logo;

  if (logo?.rawFile instanceof File) {
    await uploadToBucket(logo);
  }

  return {
    ...params,
    data: {
      ...params.data,
      logo,
    },
  };
};

const getDataProviderWithCustomMethods = () => {
  const baseDataProvider = getBaseDataProvider();
  const recruitingMethods = createRpcRecruitingMethods((fn, args) =>
    getSupabaseClient().rpc(fn, args),
  );

  return {
    ...baseDataProvider,
    ...recruitingMethods,
    async getList(resource: string, listParams: GetListParams) {
      const params = {
        ...listParams,
        filter: toSafeFilter(listParams.filter),
      };
      if (resource === "units") {
        return baseDataProvider.getList("units_summary", params);
      }
      if (resource === "candidates") {
        return baseDataProvider.getList("candidates_summary", params);
      }
      if (resource === "activity_log") {
        const { data, total } = await baseDataProvider.getList(
          "activity_log",
          params,
        );
        // Rename snake_case view columns to camelCase to match Activity type
        return {
          data: data.map((row: any) => ({
            ...row,
            candidateNote: row.candidate_note ?? undefined,
            candidate_note: undefined,
          })),
          total,
        };
      }

      return baseDataProvider.getList(resource, params);
    },
    async getManyReference(resource: string, params: any) {
      return baseDataProvider.getManyReference(resource, {
        ...params,
        filter: toSafeFilter(params.filter),
      });
    },
    async getOne(resource: string, params: any) {
      if (resource === "units") {
        return baseDataProvider.getOne("units_summary", params);
      }
      if (resource === "candidates") {
        return baseDataProvider.getOne("candidates_summary", params);
      }

      return baseDataProvider.getOne(resource, params);
    },

    async signUp({ email, password, first_name, last_name }: SignUpData) {
      const response = await getSupabaseClient().auth.signUp({
        email,
        password,
        options: {
          data: {
            first_name,
            last_name,
          },
        },
      });

      if (!response.data?.user || response.error) {
        console.error("signUp.error", response.error);
        throw new Error(response?.error?.message || "Failed to create account");
      }

      // Update the is initialized cache
      (getIsInitialized as any)._is_initialized_cache = true;

      return {
        id: response.data.user.id,
        email,
        password,
      };
    },
    async staffCreate(body: StaffFormData) {
      const { data, error } = await getSupabaseClient().functions.invoke<{
        data: StaffMember;
      }>("users", {
        method: "POST",
        body,
      });

      if (!data || error) {
        console.error("staffCreate.error", error);
        const errorDetails = await (async () => {
          try {
            return (await error?.context?.json()) ?? {};
          } catch {
            return {};
          }
        })();
        throw Object.assign(
          new Error(errorDetails?.message || "Failed to create the user"),
          { code: errorDetails?.code, email: errorDetails?.email },
        );
      }

      return data.data;
    },
    async staffUpdate(
      id: Identifier,
      data: Partial<Omit<StaffFormData, "password">>,
    ) {
      const {
        email,
        secondary_emails,
        first_name,
        last_name,
        administrator,
        avatar,
        disabled,
      } = data;

      let storedAvatar = avatar;
      if (avatar?.rawFile instanceof File) {
        // A copy: the form still shows the preview held by the original
        storedAvatar = await uploadToBucket({ ...avatar });
        // uploadToBucket gives the picture back as it is if it cannot read it
        if (/^(data|blob):/.test(storedAvatar.src)) {
          throw new Error("Failed to upload attachment");
        }
      }

      const { data: updatedData, error } =
        await getSupabaseClient().functions.invoke<{
          data: StaffMember;
        }>("users", {
          method: "PATCH",
          body: {
            staff_id: id,
            email,
            secondary_emails,
            first_name,
            last_name,
            administrator,
            disabled,
            avatar: toStoredFileUrls(storedAvatar),
          },
        });

      if (!updatedData || error) {
        console.error("staffUpdate.error", error);
        const errorDetails = await (async () => {
          try {
            return (await error?.context?.json()) ?? {};
          } catch {
            return {};
          }
        })();
        throw Object.assign(
          new Error(
            errorDetails?.message || "Failed to update account manager",
          ),
          { code: errorDetails?.code, email: errorDetails?.email },
        );
      }

      clearStaffMemberCache();
      return updatedData.data;
    },
    async updatePassword(id: Identifier) {
      const { data: passwordUpdated, error } =
        await getSupabaseClient().functions.invoke<boolean>("update_password", {
          method: "PATCH",
          body: {
            staff_id: id,
          },
        });

      if (!passwordUpdated || error) {
        console.error("update_password.error", error);
        throw new Error("Failed to update password");
      }

      return passwordUpdated;
    },
    async isInitialized() {
      return getIsInitialized();
    },
    async globalSearch(
      query: string,
      resources: readonly SearchResourceName[],
      maxResults: number,
    ): Promise<SearchResult[]> {
      const { data, error, status } = await getSupabaseClient().rpc(
        "global_search",
        { query, resources, max_results: maxResults },
      );
      if (error) {
        console.error("global_search.error", error);
        // the status lets authProvider.checkError log out an expired session
        throw new HttpError("Failed to search", status, error);
      }
      return data ?? [];
    },
    async purgeExpiredPersonalData(dryRun: boolean): Promise<PurgeResult> {
      const { data, error } = await getSupabaseClient().rpc(
        "purge_expired_personal_data",
        { p_dry_run: dryRun },
      );
      if (error) {
        console.error("purge_expired_personal_data.error", error);
        throw new Error("Failed to purge personal data");
      }
      return data;
    },
    async mergeCandidates(sourceId: Identifier, targetId: Identifier) {
      const { data, error } = await getSupabaseClient().functions.invoke(
        "merge_candidates",
        {
          method: "POST",
          body: { loserId: sourceId, winnerId: targetId },
        },
      );

      if (error) {
        console.error("merge_candidates.error", error);
        throw new Error("Failed to merge candidates");
      }

      return data;
    },
    async getConfiguration(): Promise<ConfigurationContextValue> {
      const { data } = await baseDataProvider.getOne("configuration", {
        id: 1,
      });
      return (data?.config as ConfigurationContextValue) ?? {};
    },
    async updateConfiguration(
      config: ConfigurationContextValue,
    ): Promise<ConfigurationContextValue> {
      const { data } = await baseDataProvider.update("configuration", {
        id: 1,
        data: { config },
        previousData: { id: 1 },
      });
      return data.config as ConfigurationContextValue;
    },
  } satisfies DataProvider;
};

export type CrmDataProvider = ReturnType<
  typeof getDataProviderWithCustomMethods
>;

const processConfigLogo = async (logo: any): Promise<string> => {
  if (typeof logo === "string") return logo;
  if (logo?.rawFile instanceof File) {
    await uploadToBucket(logo);
    return logo.src;
  }
  return logo?.src ?? "";
};

const lifeCycleCallbacks: ResourceCallbacks[] = [
  {
    resource: "configuration",
    beforeUpdate: async (params) => {
      const config = params.data.config;
      if (config) {
        config.lightModeLogo = await processConfigLogo(config.lightModeLogo);
        config.darkModeLogo = await processConfigLogo(config.darkModeLogo);
      }
      return params;
    },
  },
  {
    resource: "candidate_notes",
    beforeSave: async (data: CandidateNote, _, __) => {
      if (data.attachments) {
        data.attachments = await Promise.all(
          data.attachments.map((fi) => uploadToBucket(fi)),
        );
      }
      return data;
    },
  },
  {
    resource: "staff",
    beforeGetList: async (params) => {
      return applyFullTextSearch(["first_name", "last_name"])(params);
    },
    beforeSave: async (data: StaffMember, _, __) => {
      if (data.avatar) {
        await uploadToBucket(data.avatar);
      }
      return data;
    },
  },
  {
    resource: "candidates",
    beforeSave: async (data: Candidate, _, __) => {
      // The candidate resume is a file of the attachments bucket (E08)
      if (data.resume?.rawFile instanceof File) {
        data.resume = await uploadToBucket(data.resume as RAFile);
      }
      return data;
    },
    beforeGetList: async (params) => {
      return applyFullTextSearch([
        "first_name",
        "last_name",
        "unit_name",
        "title",
        "email",
        "phone",
        "background",
        "current_company",
        "location",
      ])(params);
    },
  },
  {
    resource: "units",
    beforeGetList: async (params) => {
      return applyFullTextSearch(["name", "phone_number", "website", "city"])(
        params,
      );
    },
    beforeCreate: async (params) => {
      const createParams = await processUnitLogo(params);

      return {
        ...createParams,
        data: {
          created_at: new Date().toISOString(),
          ...createParams.data,
        },
      };
    },
    beforeUpdate: async (params) => {
      return await processUnitLogo(params);
    },
  },
  {
    resource: "candidates_summary",
    beforeGetList: async (params) => {
      return applyFullTextSearch(["first_name", "last_name"])(params);
    },
  },
  {
    resource: "vacancies_summary",
    beforeGetList: async (params) => {
      return applyFullTextSearch(["title", "position_code", "skills_text"])(
        params,
      );
    },
  },
];

export const getDataProvider = () => {
  if (!window._atomicCrmConfig) {
    throw new Error(
      "config.js is not loaded: index.html must load it before the app. See https://marmelab.com/atomic-crm/doc/developers/upgrade/",
    );
  }
  if (!config.supabaseUrl) {
    throw new Error(
      "Please set the VITE_SUPABASE_URL environment variable (or supabaseUrl in config.js)",
    );
  }
  if (!config.supabasePublishableKey) {
    throw new Error(
      "Please set the VITE_SB_PUBLISHABLE_KEY environment variable (or supabasePublishableKey in config.js)",
    );
  }
  return withSignedFiles(
    withCandidateSearch(
      withLifecycleCallbacks(
        getDataProviderWithCustomMethods(),
        lifeCycleCallbacks,
      ) as CrmDataProvider,
    ),
  );
};

const applyFullTextSearch = (columns: string[]) => (params: GetListParams) => {
  if (!params.filter?.q) {
    return params;
  }
  const { q: search, ...filter } = params.filter;
  // these characters are part of the syntax of an "or" filter
  const q = String(search)
    .replace(/[,()"\\]/g, " ")
    .trim();
  if (!q) return { ...params, filter };
  return {
    ...params,
    filter: {
      ...filter,
      "@or": columns.reduce((acc, column) => {
        if (column === "email")
          return {
            ...acc,
            [`email_fts@ilike`]: q,
          };
        if (column === "phone")
          return {
            ...acc,
            [`phone_fts@ilike`]: q,
          };
        else
          return {
            ...acc,
            [`${column}@ilike`]: q,
          };
      }, {}),
    },
  };
};

const uploadToBucket = async (fi: RAFile) => {
  if (!fi.src.startsWith("blob:") && !fi.src.startsWith("data:")) {
    // Sign URL check if path exists in the bucket
    if (fi.path && isSafeObjectName(fi.path)) {
      const { error } = await getSupabaseClient()
        .storage.from(ATTACHMENTS_BUCKET)
        .createSignedUrl(fi.path, 60);

      if (!error) {
        return fi;
      }
    }
  }

  const dataContent = fi.src
    ? await fetch(fi.src)
        .then((res) => {
          if (res.status !== 200) {
            return null;
          }
          return res.blob();
        })
        .catch(() => null)
    : fi.rawFile;

  const file = fi.rawFile;
  if (dataContent == null || !file) {
    // We weren't able to download the file from its src (e.g. user must be signed in on another website to access it)
    // or the file has no content (not probable)
    // In that case, just return it as is: when trying to download it, users should be redirected to the other website
    // and see they need to be signed in. It will then be their responsibility to upload the file back to the note.
    return fi;
  }

  const fileName = `${Math.random()}${safeExtension(file.name)}`;
  const filePath = `${fileName}`;
  const { error: uploadError } = await getSupabaseClient()
    .storage.from(ATTACHMENTS_BUCKET)
    // Stored with a type the bucket allows: anything else becomes a download.
    // A preview blob: URL may have lost the file's own type.
    .upload(
      filePath,
      new Blob([dataContent], {
        type: toStoredType(
          dataContent.type && dataContent.type !== "application/octet-stream"
            ? dataContent.type
            : file.type,
        ),
      }),
    );

  if (uploadError) {
    console.error("uploadError", uploadError);
    throw new Error("Failed to upload attachment");
  }

  const { data } = getSupabaseClient()
    .storage.from(ATTACHMENTS_BUCKET)
    .getPublicUrl(filePath);

  fi.path = filePath;
  fi.src = data.publicUrl;

  // save MIME type
  const mimeType = file.type;
  fi.type = mimeType;

  return fi;
};
