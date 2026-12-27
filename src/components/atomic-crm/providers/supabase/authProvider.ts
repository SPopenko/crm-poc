import { withAuthorizationId } from "@/components/supabase/oauth-consent";
import type { AuthProvider } from "ra-core";
import { supabaseAuthProvider } from "ra-supabase-core";

import { canAccess } from "../commons/canAccess";
import { signFileUrls } from "./signedFiles";
import { markSsoStarted } from "./ssoSession";
import { getSupabaseClient } from "./supabase";

const getBaseAuthProvider = () =>
  supabaseAuthProvider(getSupabaseClient(), {
    getIdentity: async () => {
      const staffMember = await getStaffMember();

      if (staffMember == null) {
        throw new Error();
      }

      return {
        id: staffMember.id,
        fullName: `${staffMember.first_name} ${staffMember.last_name}`,
        avatar: await signFileUrls(staffMember.avatar?.src),
      };
    },
  });

// To speed up checks, we cache the initialization state in the local storage.
// It is cleared on logout.
const IS_INITIALIZED_CACHE_KEY = "RaStore.auth.is_initialized";
const CURRENT_STAFF_MEMBER_CACHE_KEY = "RaStore.auth.current_staff_member";

function getLocalStorage(): Storage | null {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export async function getIsInitialized() {
  const storage = getLocalStorage();
  const cachedValue = storage?.getItem(IS_INITIALIZED_CACHE_KEY);
  if (cachedValue != null) {
    return cachedValue === "true";
  }

  const { data, error } = await getSupabaseClient()
    .from("init_state")
    .select("is_initialized");
  // A failed request must not look like a new installation
  if (error) {
    throw error;
  }
  const isInitialized = data?.at(0)?.is_initialized > 0;

  if (isInitialized) {
    storage?.setItem(IS_INITIALIZED_CACHE_KEY, "true");
  }

  return isInitialized;
}

// The staffMember is kept in memory only, and briefly, so that a change of role or a
// disabled account takes effect without signing out.
const CURRENT_STAFF_MEMBER_TTL_MS = 60_000;
let cachedStaffMember: {
  userId: string;
  staffMember: any;
  expiresAt: number;
} | null = null;

const getStaffMember = async () => {
  const { data: dataSession, error: errorSession } =
    await getSupabaseClient().auth.getSession();

  // Shouldn't happen after login but just in case
  const userId = dataSession?.session?.user?.id;
  if (userId == null || errorSession) {
    return undefined;
  }

  if (
    cachedStaffMember?.userId === userId &&
    cachedStaffMember.expiresAt > Date.now()
  ) {
    return cachedStaffMember.staffMember;
  }

  const { data: dataStaffMember, error: errorStaffMember } =
    await getSupabaseClient()
      .from("staff")
      .select("id, first_name, last_name, avatar, administrator")
      .match({ user_id: userId })
      .single();

  // A disabled account reads no rows
  if (dataStaffMember == null || errorStaffMember) {
    return undefined;
  }

  cachedStaffMember = {
    userId,
    staffMember: dataStaffMember,
    expiresAt: Date.now() + CURRENT_STAFF_MEMBER_TTL_MS,
  };
  return dataStaffMember;
};

/** Makes the next identity read see a staff member that was just changed */
export function clearStaffMemberCache(): void {
  cachedStaffMember = null;
}

function clearCache() {
  clearStaffMemberCache();
  const storage = getLocalStorage();
  storage?.removeItem(IS_INITIALIZED_CACHE_KEY);
  // Written by earlier versions
  storage?.removeItem(CURRENT_STAFF_MEMBER_CACHE_KEY);
}

export const getAuthProvider = (): AuthProvider => {
  const baseAuthProvider = getBaseAuthProvider();
  return {
    ...baseAuthProvider,
    login: async (params) => {
      if (params.ssoDomain) {
        markSsoStarted();
        const { error } = await getSupabaseClient().auth.signInWithSSO({
          domain: params.ssoDomain,
        });
        if (error) {
          throw error;
        }
        return;
      }
      return baseAuthProvider.login(params);
    },
    // PostgREST also answers 403 to a refused write (a closed vacancy, a row
    // that belongs to someone else): sign out only if the account can no longer
    // be read. Any doubt signs out.
    checkError: async (error) => {
      if (error?.status === 403) {
        clearStaffMemberCache();
        const staffMember = await getStaffMember().catch(() => undefined);
        if (staffMember != null) return;
      }
      return baseAuthProvider.checkError(error);
    },
    logout: async () => {
      clearCache();
      // Preserve independent MCP OAuth and other browser sessions.
      const { error } = await getSupabaseClient().auth.signOut({
        scope: "local",
      });
      if (error) {
        throw error;
      }
    },
    checkAuth: async () => {
      // Users are on the set-password page, nothing to do
      if (
        window.location.pathname === "/set-password" ||
        window.location.hash.includes("#/set-password")
      ) {
        return;
      }
      // Users are on the forgot-password page, nothing to do
      if (
        window.location.pathname === "/forgot-password" ||
        window.location.hash.includes("#/forgot-password")
      ) {
        return;
      }
      // Users are on the sign-up page, nothing to do
      if (
        window.location.pathname === "/sign-up" ||
        window.location.hash.includes("#/sign-up")
      ) {
        return;
      }

      let isInitialized: boolean;
      try {
        isInitialized = await getIsInitialized();
      } catch (error) {
        // A passing failure must not sign out someone who has a session
        const { data } = await getSupabaseClient().auth.getSession();
        if (data.session) return;
        throw error;
      }

      if (!isInitialized) {
        await getSupabaseClient().auth.signOut({ scope: "local" });
        throw {
          redirectTo: "/sign-up",
          message: false,
        };
      }

      // Invitation and recovery links are handled by handleCallback alone, so
      // only the stored session counts here
      const { data } = await getSupabaseClient().auth.getSession();
      if (data.session == null) {
        return Promise.reject();
      }
    },
    /** Whose password the page sets, and who else is signed in here */
    getSetPasswordAccounts: async (accessToken: string) => {
      const { auth } = getSupabaseClient();
      const { data, error } = await auth.getUser(accessToken);
      if (error) {
        throw error;
      }
      const { data: current } = await auth.getSession();
      return {
        email: data.user.email,
        signedInAs:
          current.session && current.session.user.id !== data.user.id
            ? current.session.user.email
            : undefined,
      };
    },
    signOutHere: async () => {
      clearCache();
      await getSupabaseClient().auth.signOut({ scope: "local" });
    },
    canAccess: async (params) => {
      // Throwing here would send the person to a blank error page
      const isInitialized = await getIsInitialized().catch(() => false);
      if (!isInitialized) return false;

      // Get the current user
      const staffMember = await getStaffMember();
      if (staffMember == null) return false;

      // Compute access rights from the staffMember role
      const role = staffMember.administrator ? "admin" : "user";
      return canAccess(role, params);
    },
    getAuthorizationDetails(authorizationId: string) {
      return withAuthorizationId(authorizationId, () =>
        getSupabaseClient().auth.oauth.getAuthorizationDetails(authorizationId),
      );
    },
    approveAuthorization(authorizationId: string) {
      return withAuthorizationId(authorizationId, () =>
        getSupabaseClient().auth.oauth.approveAuthorization(authorizationId),
      );
    },
    denyAuthorization(authorizationId: string) {
      return withAuthorizationId(authorizationId, () =>
        getSupabaseClient().auth.oauth.denyAuthorization(authorizationId),
      );
    },
  };
};
